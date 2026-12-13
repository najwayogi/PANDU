<script lang="ts">
	import { page } from '$app/state';
	import { archivePoint } from '#lib/api/client.ts';
	import { ApiError, type MapPoint, type PointType } from '#lib/api/types.ts';
	import CsvPanel from '#lib/components/operator/CsvPanel.svelte';
	import TitikForm from '#lib/components/operator/TitikForm.svelte';
	import Pager from '#lib/components/Pager.svelte';
	import { typeLabels } from '#lib/components/point-meta.ts';
	import { krbLabels } from '#lib/data/peta-contoh.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { pointTypes } from '#lib/utils/titik.ts';

	const PER_PAGE = 20;

	let search = $state('');
	let type = $state<PointType | ''>('');
	let pageNumber = $state(0);
	/** `null` = formulir tertutup; `{}` = tambah baru. */
	let editing = $state.raw<{ point?: MapPoint } | null>(null);
	let confirming = $state('');
	let message = $state('');
	let error = $state('');

	const found = $derived(
		titik.points
			.filter(
				(point) =>
					point.status === 'aktif' &&
					(!type || point.type === type) &&
					point.name.toLowerCase().includes(search.trim().toLowerCase())
			)
			.sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name))
	);
	const pages = $derived(Math.max(1, Math.ceil(found.length / PER_PAGE)));
	const current = $derived(Math.min(pageNumber, pages - 1));
	const rows = $derived(found.slice(current * PER_PAGE, (current + 1) * PER_PAGE));

	function edit(point?: MapPoint) {
		message = '';
		error = '';
		editing = { point };
		scrollTo({ top: 0 });
	}

	function close(text = '') {
		editing = null;
		message = text;
	}

	let linked = '';
	$effect(() => {
		const id = page.url.searchParams.get('id');
		if (!id || id === linked) return;
		const point = titik.points.find((item) => item.id === id);
		if (!point) return;
		linked = id;
		edit(point);
	});

	async function archive(point: MapPoint) {
		if (confirming !== point.id) {
			confirming = point.id;
			return;
		}
		confirming = '';
		error = '';
		try {
			await archivePoint(point.id, point.version);
			message = `${point.name} diarsipkan.`;
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Gagal mengarsipkan.';
		}
		await titik.sync();
	}
</script>

<svelte:head>
	<title>Lokasi & titik — PANDU Operator</title>
</svelte:head>

<div class="stack">
	<h2>Lokasi & titik</h2>
	{#if message}<p class="card-inner" role="status">{message}</p>{/if}
	{#if error}<p class="card-inner" role="alert"><strong>{error}</strong></p>{/if}

	{#if editing}
		{#key editing}
			<TitikForm point={editing.point} onclose={close} />
		{/key}
	{:else}
		<button type="button" class="btn" onclick={() => edit()}>Tambah titik</button>
	{/if}

	<CsvPanel points={found} />

	<section class="card" aria-labelledby="l-list">
		<h3 id="l-list">Data titik aktif ({found.length})</h3>
		<div class="row filters">
			<label class="field grow">
				Cari nama
				<input type="search" bind:value={search} maxlength="60" />
			</label>
			<label class="field">
				Jenis
				<select bind:value={type}>
					<option value="">Semua</option>
					{#each pointTypes as value (value)}
						<option {value}>{typeLabels[value]}</option>
					{/each}
				</select>
			</label>
		</div>
		<div class="table-wrap">
			<table class="table">
				<thead>
					<tr>
						<th scope="col">Nama</th>
						<th scope="col">Jenis</th>
						<th scope="col">Zona</th>
						<th scope="col">Data</th>
						<th scope="col">Aksi</th>
					</tr>
				</thead>
				<tbody>
					{#each rows as point (point.id)}
						<tr>
							<td>{point.name}</td>
							<td>{typeLabels[point.type]}</td>
							<td>{point.zonaKRB ? krbLabels[point.zonaKRB] : '—'}</td>
							<td>
								{#if point.type === 'posko'}
									{point.occupancy ?? '?'} / {point.capacity ?? '?'}
								{:else if point.type === 'hambatan'}
									radius {point.radiusM} m
								{:else}
									{point.estimatedTotal ?? '?'} jiwa
								{/if}
							</td>
							<td>
								<div class="actions">
									<button type="button" class="btn btn-secondary" onclick={() => edit(point)}>
										Ubah
									</button>
									<button type="button" class="btn btn-secondary" onclick={() => archive(point)}>
										{confirming === point.id ? 'Yakin arsipkan?' : 'Arsipkan'}
									</button>
								</div>
							</td>
						</tr>
					{:else}
						<tr><td colspan="5">Tidak ada titik yang cocok.</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
		<Pager bind:page={pageNumber} {pages} />
	</section>
</div>

<style>
	.filters {
		margin: 10px 0;
	}
	.actions {
		display: flex;
		gap: 8px;
	}
</style>
