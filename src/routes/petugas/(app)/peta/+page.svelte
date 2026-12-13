<script lang="ts">
	import MapLegend from '#lib/components/MapLegend.svelte';
	import MapView from '#lib/components/MapView.svelte';
	import { facilityStatusLabels, facilityTypes } from '#lib/data/fasilitas.ts';
	import { petugas } from '#lib/stores/petugas.svelte.ts';
	import { warga } from '#lib/stores/warga.svelte.ts';
	import { onMount } from 'svelte';
	import { krbLabels } from '#lib/data/peta-contoh.ts';

	onMount(() => warga.refresh(null));

	const points = $derived(
		petugas.facilities.map((facility) => ({
			id: facility.id,
			lat: facility.lat,
			lng: facility.lng,
			kind: 'fasilitas' as const,
			icon: facilityTypes[facility.type].icon,
			label: `${facility.name}: ${facilityStatusLabels[facility.status]}`
		}))
	);
</script>

<svelte:head>
	<title>Peta petugas — PANDU</title>
</svelte:head>

<div class="stack">
	<h2>Peta petugas</h2>
	<div class="layout">
		<div class="big-map">
			<MapView shelters={warga.shelters ?? []} {points} />
		</div>
		<div class="stack">
			<MapLegend officer />
			<section class="card" aria-labelledby="points-title">
				<h3 id="points-title">Daftar titik dan desa</h3>
				<p class="muted">Desa yang ditambahkan manual belum punya titik di peta.</p>
				<ul>
					{#each warga.shelters ?? [] as shelter (shelter.id)}
						<li>Pos: {shelter.name}</li>
					{/each}
					{#each points as point (point.id)}
						<li>{point.label}</li>
					{/each}
					{#each petugas.ranked as item (item.id)}
						<li>
							{item.name}, {krbLabels[item.krb]}: {petugas.count(item.id)} dari {petugas.total(item)}
							jiwa dievakuasi
						</li>
					{/each}
				</ul>
			</section>
		</div>
	</div>
</div>

<style>
	.layout {
		display: flex;
		flex-direction: column;
		gap: var(--gap);
	}
	.big-map {
		height: clamp(340px, 58dvh, 640px);
		border: 1px solid var(--border);
		border-radius: var(--radius-inner);
		overflow: hidden;
	}
	ul {
		margin: 8px 0 0;
		padding-left: 18px;
	}
	li + li {
		margin-top: 6px;
	}
	@media (min-width: 1024px) {
		.layout {
			display: grid;
			grid-template-columns: minmax(0, 1fr) 320px;
			align-items: start;
		}
	}
</style>
