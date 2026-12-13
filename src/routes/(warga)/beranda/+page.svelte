<script lang="ts">
	import { goto } from '$app/navigation';
	import { isMock, rankShelters } from '#lib/api/client.ts';
	import { config } from '#lib/api/config.ts';
	import AttributionFooter from '#lib/components/AttributionFooter.svelte';
	import EstimateCard from '#lib/components/EstimateCard.svelte';
	import MapPanel from '#lib/components/MapPanel.svelte';
	import PermissionCard from '#lib/components/PermissionCard.svelte';
	import ShelterCard from '#lib/components/ShelterCard.svelte';
	import StatusCard from '#lib/components/StatusCard.svelte';
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { location } from '#lib/stores/location.svelte.ts';
	import { simulation } from '#lib/stores/simulasi.svelte.ts';
	import { warga } from '#lib/stores/warga.svelte.ts';
	import { isStale } from '#lib/utils/time.ts';
	import Map from '~icons/lucide/map';

	const stale = (iso: string) => isStale(iso, config.staleMinutes, clock.now);

	const ranked = $derived(
		location.position && !location.outOfArea && warga.shelters
			? rankShelters(warga.shelters, location.position)
			: []
	);
	// Selama simulasi, yang disarankan adalah posko dengan rute teraman, bukan yang terdekat lurus.
	const nearest = $derived(
		ranked.find((item) => item.id === simulation.target?.id) ?? ranked[0] ?? null
	);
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
		sample={isMock || simulation.active}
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
		<h2 id="mini-map-title">Peta</h2>
		<MapPanel shelters={warga.shelters ?? []} target={nearest} />
		<p class="muted">
			Jangan melewati area berarsir. Zona bahaya ini ilustrasi, bukan peta KRB resmi.
		</p>
		<a class="btn btn-secondary btn-block" href="/peta">
			<Map width="20" height="20" aria-hidden="true" />
			Buka peta lengkap
		</a>
	</section>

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
</style>
