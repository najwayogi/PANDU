<!-- Peta warga: posisi, rute ke tujuan, dan kompas mengambang. Dipakai Beranda dan Peta. -->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import type { Shelter } from '#lib/api/types.ts';
	import { location } from '#lib/stores/location.svelte.ts';
	import { roadRoute } from '#lib/stores/rute.svelte.ts';
	import Compass from '~icons/lucide/compass';
	import LocateFixed from '~icons/lucide/locate-fixed';
	import X from '~icons/lucide/x';
	import CompassWidget from './CompassWidget.svelte';
	import MapView from './MapView.svelte';

	type Target = Omit<Shelter, 'distanceKm'>;
	let {
		target = null,
		...map
	}: Omit<ComponentProps<typeof MapView>, 'position' | 'target' | 'route'> & {
		target?: Target | null;
	} = $props();

	let view = $state<ReturnType<typeof MapView>>();
	let showCompass = $state(false);
	/** Tombol "posisi saya" ditekan sebelum GPS menjawab. */
	let follow = false;

	const position = $derived(location.position);
	const road = roadRoute(
		() => (location.outOfArea ? null : position),
		() => target
	);

	$effect(() => {
		if (position && follow) {
			follow = false;
			view?.moveTo(position);
		}
	});

	function locate() {
		follow = true;
		if (location.mode === 'gps') location.useGps();
		if (position) view?.moveTo(position);
		else if (location.mode === 'manual') location.pickerOpen = true;
	}
</script>

<div class="panel">
	<div class="area">
		<MapView bind:this={view} {...map} {position} {target} route={road.current?.path} cooperative />

		<div class="tools">
			<button type="button" onclick={locate}>
				<LocateFixed width="20" height="20" aria-hidden="true" />
				Posisi saya
			</button>
			<button type="button" aria-expanded={showCompass} onclick={() => (showCompass = !showCompass)}>
				<Compass width="20" height="20" aria-hidden="true" />
				Kompas
			</button>
		</div>

		{#if showCompass}
			<div class="floating">
				<button type="button" class="close" aria-label="Tutup kompas" onclick={() => (showCompass = false)}>
					<X width="20" height="20" aria-hidden="true" />
				</button>
				<CompassWidget position={location.outOfArea ? null : position} {target} />
			</div>
		{/if}
	</div>

	<p class="info" role="status">
		{#if !position}
			{location.gpsStatus === 'locating'
				? 'Mencari posisi Anda…'
				: location.message || 'Posisi Anda belum diketahui.'}
			<button type="button" onclick={() => (location.pickerOpen = true)}>Pilih desa</button>
		{:else if location.outOfArea}
			Posisi Anda di luar area Semeru, jadi rute tidak digambar.
			<button type="button" onclick={() => (location.pickerOpen = true)}>Pilih desa</button>
		{:else if target && road.current}
			Rute jalan ke <strong>{target.name}</strong>: {road.current.km} km, sekitar
			{road.current.minutes} menit.
			{#if road.current.krb}<strong>Melewati zona bahaya KRB {road.current.krb}.</strong>{/if}
			Tetap ikuti arahan petugas.
		{:else if target}
			Garis putus-putus ke <strong>{target.name}</strong> hanya arah lurus, bukan rute jalan.
		{/if}
	</p>
</div>

<style>
	.panel {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.area {
		position: relative;
		height: clamp(380px, 62dvh, 640px);
		border: 1px solid var(--border);
		border-radius: var(--radius-inner);
		overflow: hidden;
	}
	.tools {
		position: absolute;
		left: 10px;
		bottom: 10px;
		display: flex;
		gap: 8px;
		z-index: 2;
	}
	.tools button,
	.close {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: var(--tap);
		padding: 0 14px;
		border: 1px solid var(--border);
		border-radius: var(--radius-pill);
		background: var(--bg);
		color: var(--text);
		box-shadow: 0 2px 8px rgba(11, 18, 32, 0.3);
		font-weight: 700;
		cursor: pointer;
	}
	.floating {
		position: absolute;
		top: 10px;
		left: 10px;
		width: min(230px, calc(100% - 20px));
		max-height: calc(100% - 76px);
		overflow-y: auto;
		z-index: 3;
		border-radius: var(--radius-inner);
		box-shadow: 0 6px 24px rgba(11, 18, 32, 0.35);
	}
	.floating :global(.compass) {
		gap: 6px;
		padding: 10px;
		font-size: 0.8125rem;
	}
	.floating :global(.compass svg) {
		max-width: 120px;
	}
	.floating :global(.compass header) {
		padding-right: 48px;
	}
	.close {
		position: absolute;
		top: 8px;
		right: 8px;
		z-index: 1;
		padding: 0 10px;
		box-shadow: none;
	}
	.info button {
		border: none;
		background: none;
		color: var(--primary);
		font-weight: 800;
		text-decoration: underline;
		cursor: pointer;
	}
</style>
