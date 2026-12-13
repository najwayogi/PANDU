<script lang="ts">
	import { listAuditLog } from '#lib/api/client.ts';
	import { ApiError, type AuditLog } from '#lib/api/types.ts';
	import Pager from '#lib/components/Pager.svelte';
	import { dasbor } from '#lib/stores/dasbor.svelte.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { formatDateTime } from '#lib/utils/time.ts';

	/** Sama dengan ukuran halaman di API. */
	const PAGE_SIZE = 20;

	let search = $state('');
	let pageNumber = $state(0);
	let items = $state.raw<AuditLog[]>([]);
	let total = $state(0);
	let error = $state('');

	const pages = $derived(Math.max(1, Math.ceil(total / PAGE_SIZE)));

	$effect(() => {
		const wanted = pageNumber + 1;
		const query = search;
		let current = true;
		listAuditLog(wanted, query).then(
			(result) => {
				if (!current) return;
				items = result.items;
				total = result.total;
				error = '';
			},
			(cause) => {
				if (current) error = cause instanceof ApiError ? cause.message : 'Gagal memuat log.';
			}
		);
		return () => (current = false);
	});

	const target = (entry: AuditLog) =>
		titik.points.find((point) => point.id === entry.targetId)?.name ??
		dasbor.accounts.find((account) => account.userId === entry.targetId)?.name ??
		'—';
</script>

<svelte:head>
	<title>Log aktivitas — PANDU Operator</title>
</svelte:head>

<div class="stack">
	<h2>Log aktivitas</h2>
	<p class="muted">Hanya baca.</p>
	<label class="field">
		Cari aksi, pelaku, atau nama titik
		<input type="search" bind:value={search} oninput={() => (pageNumber = 0)} maxlength="60" />
	</label>
	{#if error}<p class="card-inner" role="alert"><strong>{error}</strong></p>{/if}
	<div class="card table-wrap">
		<table class="table">
			<thead>
				<tr>
					<th scope="col">Waktu</th>
					<th scope="col">Pelaku</th>
					<th scope="col">Aksi</th>
					<th scope="col">Sasaran</th>
				</tr>
			</thead>
			<tbody>
				{#each items as entry (entry.id)}
					<tr>
						<td>{formatDateTime(entry.at)}</td>
						<td>{dasbor.name(entry.actorId)}</td>
						<td>{entry.action} {entry.targetType}</td>
						<td>{target(entry)}</td>
					</tr>
				{:else}
					<tr><td colspan="4">Belum ada catatan yang cocok.</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
	<Pager bind:page={pageNumber} {pages} />
</div>
