<script lang="ts">
	import { untrack } from 'svelte';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import TaskCard from '#lib/components/TaskCard.svelte';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { tugas } from '#lib/stores/tugas.svelte.ts';

	let error = $state('');

	const fresh = $derived(tugas.assignments.filter((item) => item.state !== 'diterima'));
	// Prioritas zona: KRB III, lalu II, lalu I.
	const places = $derived(
		titik.points
			.filter((point) => tugas.locationIds.has(point.id) && point.status === 'aktif')
			.sort((a, b) => (b.zonaKRB ?? 0) - (a.zonaKRB ?? 0) || a.name.localeCompare(b.name))
	);
	const nameOf = (id: string) => titik.points.find((point) => point.id === id)?.name ?? id;

	$effect(() => {
		if (tugas.assignments.some((item) => item.state === 'terkirim')) {
			untrack(() => void tugas.markRead('penugasan'));
		}
	});

	async function accept(id: string) {
		error = '';
		try {
			await tugas.accept('penugasan', id);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Gagal menyimpan.';
		}
	}
</script>

<svelte:head>
	<title>Tugas — PANDU</title>
</svelte:head>

<div class="stack">
	<div>
		<h2>Tugas</h2>
		<p class="muted">Lokasi dari operator, urut prioritas zona (ilustrasi). Bukan data resmi.</p>
	</div>
	{#if error}<p class="card-inner" role="alert"><strong>{error}</strong></p>{/if}

	{#each fresh as item (item.id)}
		<section class="card" aria-label="Penugasan baru">
			<h3>Penugasan baru</h3>
			<p>{item.locationIds.map(nameOf).join(', ')}</p>
			<button type="button" class="btn btn-block" onclick={() => accept(item.id)}>Terima</button>
		</section>
	{/each}

	{#if places.length}
		<div class="grid">
			{#each places as point (point.id)}
				<TaskCard {point} />
			{/each}
		</div>
	{:else if !tugas.loaded && !tugas.error}
		<StateMessage kind="loading" title="Memuat tugas…" />
	{:else}
		<StateMessage kind={tugas.error ? 'error' : 'empty'} title="Belum ada lokasi tugas">
			{tugas.error || 'Lokasi muncul di sini setelah operator membuat penugasan.'}
		</StateMessage>
	{/if}
</div>

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
		align-items: start;
		gap: var(--gap);
	}
</style>
