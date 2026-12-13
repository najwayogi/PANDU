<script lang="ts">
	import { goto } from '$app/navigation';
	import { isMock, rankShelters } from '#lib/api/client.ts';
	import { config } from '#lib/api/config.ts';
	import AttributionFooter from '#lib/components/AttributionFooter.svelte';
	import CompassWidget from '#lib/components/CompassWidget.svelte';
	import EstimateCard from '#lib/components/EstimateCard.svelte';
	import MapView from '#lib/components/MapView.svelte';
	import PermissionCard from '#lib/components/PermissionCard.svelte';
	import ShelterCard from '#lib/components/ShelterCard.svelte';
	import StatusCard from '#lib/components/StatusCard.svelte';
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { location } from '#lib/stores/location.svelte.ts';
	import { warga } from '#lib/stores/warga.svelte.ts';
	import { isStale } from '#lib/utils/time.ts';
	import Compass from '~icons/lucide/compass';
	import Map from '~icons/lucide/map';

	let showCompass = $state(false);

	const stale = (iso: string) => isStale(iso, config.staleMinutes, clock.now);

	const ranked = $derived(
		location.position && !location.outOfArea && warga.shelters
			? rankShelters(warga.shelters, location.position)
			: []
	);
	const nearest = $derived(ranked[0] ?? null);
	const estimate = $derived(warga.estimate?.value ?? null);
	// "Tidak ada kejadian" hanya boleh dikatakan bila jawabannya masih baru.
	const noEventExpired = $derived(
		!!warga.estimate && !warga.estimate.value && stale(warga.estimate.fetchedAt)
	);
	const estimateError = $derived(
		noEventExpired ? 'Informasi terakhir sudah kedaluwarsa.' : warga.estimateError
	);
</script>

<svelte:head>
	<title>Beranda — PANDU</title>
</svelte:head>

<div class="beranda stack">
	<StatusCard
		status={warga.status}
		stale={!!warga.status && stale(warga.status.updatedAt)}
		loading={warga.statusLoading}
		error={warga.statusError}
		sample={isMock}
		onretry={() => warga.refresh(location.areaId)}
	/>

	{#if !location.position}
		<PermissionCard
			onenable={() => location.useGps()}
			onmanual={() => (location.pickerOpen = true)}
			busy={location.gpsStatus === 'locating'}
			message={location.message}
		/>
	{/if}

	<EstimateCard
		{estimate}
		hasLocation={!!location.position}
		outOfArea={location.outOfArea}
		stale={!!estimate && stale(estimate.computedAt)}
		loading={warga.estimateLoading && !warga.estimate}
		error={estimateError}
		now={clock.now}
	/>

	{#if location.position && !location.outOfArea}
		<ShelterCard
			shelter={nearest}
			loading={!warga.shelters && !warga.sheltersError}
			error={warga.sheltersError}
			sample={isMock}
			onroute={(shelter) => goto(`/peta?pos=${encodeURIComponent(shelter.id)}`)}
		/>
	{/if}

	<section class="card map-card" aria-labelledby="mini-map-title">
		<h2 id="mini-map-title">Peta ringkas</h2>
		<MapView
			compact
			position={location.outOfArea ? null : location.position}
			shelters={warga.shelters ?? []}
		/>
		<p class="muted">
			Jangan melewati area berarsir. Zona bahaya ini ilustrasi, bukan peta KRB resmi.
		</p>
		<div class="actions">
			<a class="btn btn-secondary" href="/peta">
				<Map width="20" height="20" aria-hidden="true" />
				Buka peta
			</a>
			<button
				type="button"
				class="btn btn-secondary"
				aria-expanded={showCompass}
				onclick={() => (showCompass = !showCompass)}
			>
				<Compass width="20" height="20" aria-hidden="true" />
				Kompas
			</button>
		</div>
	</section>

	{#if showCompass}
		<CompassWidget position={location.position} target={nearest} />
	{/if}

	<AttributionFooter updatedAt={warga.status?.updatedAt ?? null} />
</div>

<style>
	/* Dipadatkan agar status, estimasi, dan pos cepat terlihat. */
	.beranda {
		--card-pad: 14px;
		--gap: 12px;
	}
	.map-card {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
	.actions .btn {
		padding: 0 12px;
	}
</style>
