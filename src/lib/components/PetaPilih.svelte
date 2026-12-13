<!--
  Peta dengan mode pilih lokasi: crosshair tetap di tengah, peta yang digeser. Di luar mode itu
  berperilaku seperti `MapView`. Tombol ada di bawah peta agar tidak bentrok dengan gestur geser.
-->
<script lang="ts">
	import { simulation } from '#lib/stores/simulasi.svelte.ts';
	import { DEMO_POSITION } from '#lib/utils/simulasi.ts';
	import { tick, untrack, type ComponentProps } from 'svelte';
	import { config } from '#lib/api/config.ts';
	import type { LatLng } from '#lib/api/types.ts';
	import MapView from '#lib/components/MapView.svelte';
	import { desaList } from '#lib/data/desa.ts';
	import { distanceKm, formatDistance } from '#lib/utils/geo.ts';
	import { inBbox } from '#lib/utils/titik.ts';
	import Check from '~icons/lucide/check';
	import LocateFixed from '~icons/lucide/locate-fixed';

	interface Props extends Omit<ComponentProps<typeof MapView>, 'picking' | 'oncenter'> {
		picking: boolean;
		/** Tinggi peta (nilai CSS). */
		height: string;
		onpick: (at: LatLng) => void;
		oncancel: () => void;
	}

	let { picking, height, onpick, oncancel, draft = null, ...map }: Props = $props();

	let view = $state<ReturnType<typeof MapView>>();
	let root: HTMLDivElement;
	let center = $state.raw<LatLng | null>(null);
	let locating = $state(false);
	let gpsError = $state('');

	const inside = $derived(!!center && inBbox(center, config.areaBbox));
	const nearest = $derived.by(() => {
		const at = center;
		if (!at) return null;
		const [desa] = [...desaList].sort((a, b) => distanceKm(at, a) - distanceKm(at, b));
		return desa ? `Dekat ${desa.name} (${formatDistance(distanceKm(at, desa))})` : null;
	});

	$effect(() => {
		if (!picking) return;
		// Hanya bergantung pada `picking`: GPS yang datang belakangan tidak boleh menggeser peta.
		untrack(() => {
			gpsError = '';
			locating = false;
			// Mulai dari lokasi yang sudah dipilih, bila ada.
			if (draft) view?.moveTo(draft);
		});
		void tick().then(() => root.scrollIntoView({ block: 'start' }));
	});

	/* GPS diambil sekali, hanya saat tombol ditekan. */
	function useMyLocation() {
		gpsError = '';
		if (simulation.active) return void view?.moveTo(DEMO_POSITION);
		if (!('geolocation' in navigator)) return void (gpsError = 'Perangkat ini tidak punya GPS.');
		locating = true;
		navigator.geolocation.getCurrentPosition(
			({ coords }) => {
				locating = false;
				const at = { lat: coords.latitude, lng: coords.longitude };
				if (!picking) return;
				if (!inBbox(at, config.areaBbox)) {
					gpsError = 'Posisi Anda di luar wilayah Semeru. Geser peta secara manual.';
					return;
				}
				view?.moveTo(at);
			},
			(error) => {
				locating = false;
				gpsError =
					error.code === error.PERMISSION_DENIED
						? 'Izin lokasi ditolak. Geser peta secara manual.'
						: 'Posisi belum bisa didapat. Geser peta secara manual.';
			},
			{ enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 }
		);
	}
</script>

<div class="pick" bind:this={root}>
	<div class="frame" style:height>
		<MapView
			bind:this={view}
			{...map}
			{picking}
			draft={picking ? null : draft}
			oncenter={(at) => (center = at)}
		/>
		{#if picking && center}
			<p class="readout">
				{#if inside}
					<strong>{nearest}</strong>
				{:else}
					<strong>Di luar wilayah Semeru</strong>
				{/if}
				<span>{center.lat.toFixed(5)}, {center.lng.toFixed(5)}</span>
			</p>
		{/if}
	</div>

	{#if picking}
		<p class="muted">Geser peta sampai tanda silang tepat di lokasi, atau ketuk titiknya.</p>
		{#if gpsError}<p class="card-inner" role="alert">{gpsError}</p>{/if}
		<button
			type="button"
			class="btn btn-block"
			disabled={!inside}
			onclick={() => center && onpick(center)}
		>
			<Check width="20" height="20" aria-hidden="true" />
			Pilih lokasi ini
		</button>
		<div class="row">
			<button type="button" class="btn btn-secondary" disabled={locating} onclick={useMyLocation}>
				<LocateFixed width="20" height="20" aria-hidden="true" />
				{locating ? 'Mencari…' : 'Gunakan lokasi saya'}
			</button>
			<button type="button" class="btn btn-secondary" onclick={oncancel}>Batal</button>
		</div>
	{/if}
</div>

<style>
	.pick {
		display: flex;
		flex-direction: column;
		gap: 8px;
		scroll-margin-top: 8px;
	}
	.frame {
		position: relative;
		border: 1px solid var(--border);
		border-radius: var(--radius-inner);
		overflow: hidden;
	}
	/* Tepat di bawah tanda silang. */
	.readout {
		position: absolute;
		top: calc(50% + 30px);
		left: 50%;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: max-content;
		max-width: 90%;
		padding: 4px 10px;
		border: 2px solid #0b1220;
		border-radius: 10px;
		background: #ffffff;
		color: #0b1220;
		font-size: 0.875rem;
		text-align: center;
		transform: translateX(-50%);
		pointer-events: none;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.row > .btn {
		flex: 1;
	}
</style>
