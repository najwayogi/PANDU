<!--
  Pembungkus peta. Ganti isi komponen ini bila pindah ke PMTiles; halaman hanya memakai props-nya.
  TODO(offline): daftarkan protokol `pmtiles://` dengan addProtocol dan baca tile dari penyimpanan.
-->
<script lang="ts">
	import 'maplibre-gl/dist/maplibre-gl.css';
	import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
	import type * as MapLibre from 'maplibre-gl';
	import { mount, onMount, unmount, untrack, type Component } from 'svelte';
	import { config } from '#lib/api/config.ts';
	import type { KrbZone, LatLng, Shelter } from '#lib/api/types.ts';
	import { krbLabels, summit, zoneGeoJson } from '#lib/data/peta-contoh.ts';
	import { distanceKm } from '#lib/utils/geo.ts';
	import Mountain from '~icons/lucide/mountain';
	import Tent from '~icons/lucide/tent';

	type Icon = Component<{ width?: string; height?: string; 'aria-hidden'?: 'true' }>;

	interface Props {
		position?: LatLng | null;
		shelters?: (Omit<Shelter, 'distanceKm'>)[];
		/** Pos tujuan: digambar garis arah lurus dari posisi pengguna. */
		target?: Omit<Shelter, 'distanceKm'> | null;
		/** Rute jalan [lng, lat] menuju `target`; tanpa ini hanya garis arah lurus. */
		route?: [number, number][];
		/** Satu jari menggulir halaman, dua jari menggeser peta. */
		cooperative?: boolean;
		/** Peta ringkas: tidak bisa digeser agar halaman tetap mudah digulir. */
		compact?: boolean;
		onshelter?: (id: string) => void;
		/** Titik tambahan (fasilitas, lokasi terdata, data lapangan). */
		points?: (LatLng & {
			id: string;
			kind: 'fasilitas' | 'lokasi' | 'data' | 'menunggu';
			label: string;
			icon: Icon;
			onclick?: () => void;
		})[];
		/** Lingkaran radius hambatan. */
		areas?: (LatLng & { radiusM: number })[];
		/** Titik yang sedang ditambahkan. */
		draft?: LatLng | null;
		/** Pusatkan peta pada titik ini. */
		focus?: LatLng | null;
		/** Mode pilih lokasi: crosshair tetap di tengah; ketuk peta memindahkan titik ke tengah. */
		picking?: boolean;
		/** Dipanggil dengan titik tengah peta selama `picking`. */
		oncenter?: (at: LatLng) => void;
		/** Bila diisi, penanda `draft` bisa digeser. */
		ondraftmove?: (at: LatLng) => void;
	}

	let {
		position = null,
		shelters = [],
		target = null,
		route,
		cooperative = false,
		compact = false,
		onshelter,
		points: extra = [],
		areas = [],
		draft = null,
		focus = null,
		picking = false,
		oncenter,
		ondraftmove
	}: Props = $props();

	/** Pindahkan tengah peta, mis. ke posisi pengguna. */
	export function moveTo(at: LatLng) {
		map?.jumpTo({ center: [at.lng, at.lat], zoom: Math.max(map.getZoom(), 14) });
	}

	function reportCenter() {
		const at = map?.getCenter();
		if (picking && at) oncenter?.({ lat: at.lat, lng: at.lng });
	}

	$effect(() => {
		if (ready && picking) untrack(reportCenter);
	});

	let container: HTMLDivElement;
	let lib: typeof MapLibre | undefined;
	let map: MapLibre.Map | undefined;
	let ready = $state(false);
	let failed = $state(false);

	const colors: Record<KrbZone, { fill: string; line: string }> = {
		3: { fill: '#d6125e', line: '#8f0a41' },
		2: { fill: '#f4a6c8', line: '#a8487a' },
		1: { fill: '#ffe600', line: '#7d7000' }
	};

	/* Arsir berbeda per zona: III silang, II miring kanan, I miring kiri. */
	function hatch(krb: KrbZone): ImageData {
		const size = 20;
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = size;
		const ctx = canvas.getContext('2d')!;
		ctx.strokeStyle = colors[krb].line;
		ctx.lineWidth = 2;
		ctx.beginPath();
		if (krb !== 1) {
			ctx.moveTo(0, size);
			ctx.lineTo(size, 0);
		}
		if (krb !== 2) {
			ctx.moveTo(0, 0);
			ctx.lineTo(size, size);
		}
		ctx.stroke();
		return ctx.getImageData(0, 0, size, size);
	}

	function plainStyle(): MapLibre.StyleSpecification {
		const background = getComputedStyle(document.documentElement).getPropertyValue('--map-bg').trim();
		return {
			version: 8,
			sources: {},
			layers: [{ id: 'latar', type: 'background', paint: { 'background-color': background } }]
		};
	}

	function addOverlays() {
		if (!map || map.getSource('zona')) return;
		map.addSource('zona', { type: 'geojson', data: zoneGeoJson });
		for (const krb of [1, 2, 3] as KrbZone[]) {
			const filter: MapLibre.FilterSpecification = ['==', ['get', 'krb'], krb];
			if (!map.hasImage(`arsir-${krb}`)) map.addImage(`arsir-${krb}`, hatch(krb), { pixelRatio: 2 });
			map.addLayer({
				id: `zona-${krb}`,
				type: 'fill',
				source: 'zona',
				filter,
				paint: { 'fill-color': colors[krb].fill, 'fill-opacity': 0.25 }
			});
			map.addLayer({
				id: `arsir-${krb}`,
				type: 'fill',
				source: 'zona',
				filter,
				paint: { 'fill-pattern': `arsir-${krb}`, 'fill-opacity': 0.55 }
			});
			map.addLayer({
				id: `garis-${krb}`,
				type: 'line',
				source: 'zona',
				filter,
				paint: { 'line-color': colors[krb].line, 'line-width': 2 }
			});
		}
		map.addSource('radius', { type: 'geojson', data: areaData(areas) });
		map.addLayer({
			id: 'radius',
			type: 'fill',
			source: 'radius',
			paint: { 'fill-color': '#0b1220', 'fill-opacity': 0.15 }
		});
		map.addLayer({
			id: 'radius-garis',
			type: 'line',
			source: 'radius',
			paint: { 'line-color': '#0b1220', 'line-width': 2 }
		});
		map.addSource('arah', { type: 'geojson', data: directionData(position, target, route) });
		map.addLayer({
			id: 'arah-tepi',
			type: 'line',
			source: 'arah',
			layout: { 'line-cap': 'round' },
			paint: { 'line-color': '#ffffff', 'line-width': 8 }
		});
		map.addLayer({
			id: 'arah',
			type: 'line',
			source: 'arah',
			paint: { 'line-color': '#1463d6', 'line-width': 4, 'line-dasharray': route ? [1, 0] : [2, 1.5] }
		});
	}

	function areaData(list: (LatLng & { radiusM: number })[]) {
		return {
			type: 'FeatureCollection' as const,
			features: list.map(({ lat, lng, radiusM }) => {
				const dLat = radiusM / 111_320;
				const dLng = dLat / Math.cos((lat * Math.PI) / 180);
				const ring = Array.from({ length: 33 }, (_, i) => {
					const angle = (i / 32) * 2 * Math.PI;
					return [lng + dLng * Math.cos(angle), lat + dLat * Math.sin(angle)];
				});
				return {
					type: 'Feature' as const,
					properties: {},
					geometry: { type: 'Polygon' as const, coordinates: [ring] }
				};
			})
		};
	}

	function directionData(from: LatLng | null, to: LatLng | null, path: [number, number][] = []) {
		return {
			type: 'FeatureCollection' as const,
			features:
				from && to
					? [
							{
								type: 'Feature' as const,
								properties: {},
								geometry: {
									type: 'LineString' as const,
									coordinates: [[from.lng, from.lat], ...path, [to.lng, to.lat]]
								}
							}
						]
					: []
		};
	}

	/* Penanda HTML (bukan label peta) agar tampil tanpa server glyph. */
	function addMarker(
		kind: string,
		label: string,
		at: LatLng,
		icon?: Icon,
		onclick?: () => void,
		ondrag?: (at: LatLng) => void
	) {
		const element = document.createElement(onclick ? 'button' : 'div');
		element.className = `pandu-marker pandu-marker-${kind}`;
		element.setAttribute('aria-label', label);
		element.title = label;
		if (onclick) {
			element.setAttribute('type', 'button');
			element.addEventListener('click', onclick);
		} else {
			element.setAttribute('role', 'img');
		}
		const mounted = icon
			? mount(icon, { target: element, props: { width: '18', height: '18', 'aria-hidden': 'true' } })
			: null;
		const marker = new lib!.Marker({ element, draggable: !!ondrag })
			.setLngLat([at.lng, at.lat])
			.addTo(map!);
		if (ondrag) {
			marker.on('dragend', () => {
				const { lat, lng } = marker.getLngLat();
				ondrag({ lat, lng });
			});
		}
		return () => {
			marker.remove();
			if (mounted) void unmount(mounted);
		};
	}

	$effect(() => {
		if (!ready) return;
		const items = [{ kind: 'puncak', label: 'Puncak Semeru', at: summit, icon: Mountain as Icon }];
		const removers = untrack(() =>
			items.map((item) => addMarker(item.kind, item.label, item.at, item.icon))
		);
		return () => removers.forEach((remove) => remove());
	});

	$effect(() => {
		if (!ready) return;
		const list = shelters;
		const selected = target?.id;
		const removers = untrack(() =>
			list.map((shelter) =>
				addMarker(
					shelter.id === selected ? 'pos pandu-marker-tujuan' : 'pos',
					`${shelter.id === selected ? 'Tujuan: ' : ''}${shelter.name}`,
					shelter,
					Tent as Icon,
					onshelter && !compact ? () => onshelter(shelter.id) : undefined
				)
			)
		);
		return () => removers.forEach((remove) => remove());
	});

	$effect(() => {
		if (!ready) return;
		const list = extra;
		const removers = untrack(() =>
			list.map((point) =>
				addMarker(point.kind, point.label, point, point.icon, point.onclick)
			)
		);
		return () => removers.forEach((remove) => remove());
	});

	$effect(() => {
		if (!ready || !draft) return;
		const at = draft;
		return untrack(() =>
			addMarker(
				ondraftmove ? 'draf pandu-marker-geser' : 'draf',
				ondraftmove ? 'Lokasi laporan, bisa digeser' : 'Lokasi titik baru',
				at,
				undefined,
				undefined,
				ondraftmove
			)
		);
	});

	$effect(() => {
		if (!ready) return;
		(map!.getSource('radius') as MapLibre.GeoJSONSource | undefined)?.setData(areaData(areas));
	});

	$effect(() => {
		if (!ready || !position) return;
		const at = position;
		const remove = untrack(() => addMarker('saya', 'Posisi Anda', at));
		return remove;
	});

	$effect(() => {
		if (!ready) return;
		(map!.getSource('arah') as MapLibre.GeoJSONSource | undefined)?.setData(
			directionData(position, target, route)
		);
		map!.setPaintProperty('arah', 'line-dasharray', route ? [1, 0] : [2, 1.5]);
	});

	/* Sesuaikan tampilan hanya saat tujuan berubah atau posisi pertama kali didapat. */
	const viewKey = $derived(
		`${position ? 1 : 0}|${target?.id ?? ''}|${shelters.length}|${focus?.lat},${focus?.lng}`
	);
	$effect(() => {
		void viewKey;
		// Saat memilih lokasi, peta tidak boleh bergeser sendiri.
		if (ready && !untrack(() => picking)) untrack(fit);
	});

	function fit() {
		if (focus) {
			map!.jumpTo({ center: [focus.lng, focus.lat], zoom: 13 });
			return;
		}
		const points: LatLng[] = [];
		// Posisi yang jauh dari Semeru tidak dipakai agar peta tidak menjauh sampai tak terbaca.
		if (position && distanceKm(position, summit) < 60) {
			points.push(position);
			const nearest = [...shelters].sort(
				(a, b) => distanceKm(position!, a) - distanceKm(position!, b)
			)[0];
			const goal = target ?? nearest;
			// Puncak ikut ditampilkan agar area bahaya selalu terlihat.
			if (goal) points.push(goal);
			points.push(summit);
		} else if (target) {
			points.push(target, summit);
		}
		if (points.length === 0) points.push(summit, ...shelters, { lat: -8.21, lng: 113.09 });

		const bounds = new lib!.LngLatBounds();
		points.forEach((point) => bounds.extend([point.lng, point.lat]));
		map!.fitBounds(bounds, { padding: compact ? 28 : 56, maxZoom: 12.5, duration: 0 });
	}

	onMount(() => {
		let disposed = false;

		async function init() {
			lib = await import('maplibre-gl');
			if (disposed) return;
			lib.setWorkerUrl(workerUrl);
			let tiles = navigator.onLine ? config.tileUrl : '';
			map = new lib.Map({
				container,
				style: tiles || plainStyle(),
				center: [112.99, -8.17],
				zoom: 10,
				interactive: !compact,
				cooperativeGestures: cooperative,
				dragRotate: false,
				pitchWithRotate: false,
				attributionControl: tiles ? { compact: true } : false,
				locale: {
					'Map.Title': 'Peta',
					'CooperativeGesturesHandler.WindowsHelpText': 'Tahan Ctrl sambil menggulir untuk memperbesar peta',
					'CooperativeGesturesHandler.MacHelpText': 'Tahan ⌘ sambil menggulir untuk memperbesar peta',
					'CooperativeGesturesHandler.MobileHelpText': 'Geser peta dengan dua jari',
					'NavigationControl.ZoomIn': 'Perbesar',
					'NavigationControl.ZoomOut': 'Perkecil',
					'AttributionControl.ToggleAttribution': 'Tampilkan sumber peta'
				}
			});
			map.touchZoomRotate.disableRotation();
			if (!compact) map.addControl(new lib.NavigationControl({ showCompass: false }));
			map.on('move', reportCenter);
			map.on('click', (event) => {
				if (picking) map!.easeTo({ center: event.lngLat, duration: 250 });
			});
			map.on('style.load', () => {
				addOverlays();
				ready = true;
			});
			map.on('error', (event) => {
				console.warn('Peta:', event.error?.message);
				// Style dari server gagal dimuat: pakai latar polos agar zona dan pos tetap tampil.
				if (!ready && tiles) {
					tiles = '';
					map!.setStyle(plainStyle());
				}
			});
		}

		init().catch((error) => {
			console.warn('Peta tidak bisa dibuat:', error);
			failed = true;
		});

		return () => {
			disposed = true;
			ready = false;
			map?.remove();
			map = undefined;
		};
	});

	const summary = $derived(
		`Peta zona bahaya ${Object.values(krbLabels).join(', ')} (ilustrasi), pos pengungsian${extra.length ? ', fasilitas, dan titik terdata' : ''}${position ? ', dan posisi Anda' : ''}`
	);
</script>

<div class="map" class:compact class:picking role="region" aria-label={summary}>
	<div class="canvas" bind:this={container}></div>
	{#if picking && ready}
		<svg class="crosshair" viewBox="0 0 48 48" aria-hidden="true">
			{#each ['tepi', 'isi'] as layer (layer)}
				<g class={layer}>
					<circle cx="24" cy="24" r="11" />
					<path d="M24 2v16M24 30v16M2 24h16M30 24h16" />
				</g>
			{/each}
			<circle class="pusat" cx="24" cy="24" r="2.5" />
		</svg>
	{/if}
	{#if failed}
		<p class="fallback">
			Peta tidak bisa ditampilkan di perangkat ini. Daftar pos dan arahan petugas tetap berlaku.
		</p>
	{:else if !ready}
		<p class="fallback" role="status">Memuat peta…</p>
	{/if}
</div>

<style>
	.map {
		position: relative;
		height: 100%;
		min-height: 320px;
		overflow: hidden;
		border-radius: var(--radius-inner);
		background: var(--map-bg);
		/* Penanda peta tidak boleh menimpa navigasi bawah. */
		isolation: isolate;
	}
	.compact {
		min-height: 200px;
		height: 200px;
	}
	.canvas {
		position: absolute;
		inset: 0;
	}
	/* Tidak menerima sentuhan: geser di atasnya tetap menggeser peta. */
	.crosshair {
		position: absolute;
		top: calc(50% - 24px);
		left: calc(50% - 24px);
		width: 48px;
		height: 48px;
		fill: none;
		pointer-events: none;
	}
	.crosshair .tepi {
		stroke: #ffffff;
		stroke-width: 7;
		stroke-linecap: round;
	}
	.crosshair .isi {
		stroke: #0b1220;
		stroke-width: 3;
		stroke-linecap: round;
	}
	.crosshair .pusat {
		fill: #0b1220;
		stroke: #ffffff;
		stroke-width: 1.5;
	}
	/* Penanda lain tidak boleh menangkap ketukan saat memilih lokasi. */
	.map.picking :global(.maplibregl-marker),
	.map.picking :global(.maplibregl-marker::after) {
		pointer-events: none;
	}
	.fallback {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 16px;
		text-align: center;
		font-weight: 600;
	}
	.map :global(.maplibregl-ctrl-group button) {
		width: var(--tap);
		height: var(--tap);
	}
	/* Penanda peta selalu terang agar kontras di atas tile apa pun. */
	.map :global(.pandu-marker) {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		padding: 0;
		border: 2px solid #ffffff;
		border-radius: 50%;
		background: #0b1220;
		color: #ffffff;
		box-shadow: 0 1px 4px rgba(11, 18, 32, 0.5);
	}
	.map :global(button.pandu-marker) {
		cursor: pointer;
	}
	/* Area sentuh tombol penanda diperluas ke 48 px tanpa memperbesar gambarnya. */
	.map :global(button.pandu-marker::after) {
		content: '';
		position: absolute;
		inset: -10px;
	}
	.map :global(.pandu-marker-tujuan) {
		width: 42px;
		height: 42px;
		border-color: #1463d6;
		outline: 3px solid #ffffff;
	}
	.map :global(.pandu-marker-puncak) {
		background: #ffffff;
		border-color: #0b1220;
		color: #0b1220;
	}
	.map :global(.pandu-marker-fasilitas) {
		background: #ffffff;
		border-color: #0b1220;
		border-radius: 8px;
		color: #0b1220;
	}
	.map :global(.pandu-marker-lokasi) {
		border-radius: 8px;
	}
	/* Data lapangan: monokrom agar tidak tertukar dengan warna zona dan status resmi. */
	.map :global(.pandu-marker-data) {
		border-radius: 8px;
	}
	.map :global(.pandu-marker-menunggu) {
		background: #ffffff;
		border: 3px dotted #0b1220;
		border-radius: 8px;
		color: #0b1220;
	}
	.map :global(.pandu-marker-draf) {
		width: 26px;
		height: 26px;
		border: 4px solid #0b1220;
		background: #ffffff;
		outline: 3px solid #ffffff;
	}
	.map :global(.pandu-marker-geser) {
		cursor: grab;
	}
	.map :global(.pandu-marker-geser::after) {
		content: '';
		position: absolute;
		inset: -15px;
	}
	.map :global(.pandu-marker-saya) {
		width: 22px;
		height: 22px;
		border-width: 4px;
		background: #1463d6;
		box-shadow: 0 0 0 8px rgba(20, 99, 214, 0.3);
		z-index: 1;
	}
</style>
