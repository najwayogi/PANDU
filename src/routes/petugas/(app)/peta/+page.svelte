<script lang="ts">
	import PetaTitik from '#lib/components/PetaTitik.svelte';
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
	<PetaTitik navigate shelters={warga.shelters ?? []} extra={points}>
		<section class="card" aria-labelledby="other-title">
			<h3 id="other-title">Fasilitas dan progres desa</h3>
			<p class="muted">Desa yang ditambahkan manual belum punya titik di peta.</p>
			<ul>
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
	</PetaTitik>
</div>

<style>
	ul {
		margin: 8px 0 0;
		padding-left: 18px;
	}
	li + li {
		margin-top: 6px;
	}
</style>
