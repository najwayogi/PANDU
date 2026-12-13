<script lang="ts">
	import { createPoint } from '#lib/api/client.ts';
	import { config } from '#lib/api/config.ts';
	import { ApiError, type MapPoint } from '#lib/api/types.ts';
	import Pager from '#lib/components/Pager.svelte';
	import { typeLabels } from '#lib/components/point-meta.ts';
	import { rings } from '#lib/data/peta-contoh.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import {
		checkCsvFile,
		CSV_COLUMNS,
		CSV_MAX_BYTES,
		CSV_MAX_ROWS,
		readPointRows,
		toCsv,
		type CsvRow
	} from '#lib/utils/csv.ts';
	import { zoneAt } from '#lib/utils/poligon.ts';
	import { findDuplicates } from '#lib/utils/titik.ts';

	/** Yang diekspor = yang sedang tersaring di daftar. */
	let { points }: { points: MapPoint[] } = $props();

	const PER_PAGE = 20;

	let rows = $state.raw<CsvRow[]>([]);
	let pageNumber = $state(0);
	let zoneChecked = $state(false);
	let error = $state('');
	let message = $state('');
	let busy = $state(false);

	const unsafe = (row: CsvRow) =>
		!row.error && row.point.type === 'posko' && (zoneAt(row.point, rings) ?? 0) >= 2;
	const duplicate = (row: CsvRow) =>
		!row.error && findDuplicates(titik.points, row.point, config.duplicateRadiusM).length > 0;

	const valid = $derived(rows.filter((row) => !row.error));
	const risky = $derived(valid.filter(unsafe).length);
	const pages = $derived(Math.max(1, Math.ceil(rows.length / PER_PAGE)));
	const current = $derived(Math.min(pageNumber, pages - 1));
	const visible = $derived(rows.slice(current * PER_PAGE, (current + 1) * PER_PAGE));

	async function read(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		// Agar memilih berkas yang sama lagi tetap terbaca.
		const clear = () => (input.value = '');
		rows = [];
		message = '';
		zoneChecked = false;
		pageNumber = 0;
		if (!file) return;
		error = checkCsvFile(file);
		if (!error) {
			const result = readPointRows(await file.text(), config.areaBbox);
			error = result.error;
			rows = result.rows;
		}
		clear();
	}

	async function importRows() {
		if (busy || (risky && !zoneChecked)) return;
		busy = true;
		error = '';
		let done = 0;
		const failed: CsvRow[] = [];
		for (const row of valid) {
			try {
				await createPoint(row.point);
				done++;
			} catch (cause) {
				failed.push({
					...row,
					error: cause instanceof ApiError ? cause.message : 'Gagal disimpan.'
				});
			}
		}
		await titik.sync();
		rows = failed;
		message = `${done} titik diimpor${failed.length ? `, ${failed.length} gagal` : ''}.`;
		busy = false;
	}

	function download() {
		const url = URL.createObjectURL(new Blob([toCsv(points)], { type: 'text/csv' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = 'pandu-titik.csv';
		link.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}
</script>

<details class="card">
	<summary>Impor dan ekspor CSV</summary>
	<div class="stack">
		<p class="muted">
			Kolom: {CSV_COLUMNS.join(', ')}. Maksimal {CSV_MAX_BYTES / 1024} KB dan {CSV_MAX_ROWS} baris. Impor
			selalu menambah titik baru berstatus aktif.
		</p>
		<button type="button" class="btn btn-secondary" disabled={!points.length} onclick={download}>
			Ekspor {points.length} titik
		</button>
		<label class="field">
			Pilih berkas CSV
			<input type="file" accept=".csv,text/csv" disabled={busy} onchange={read} />
		</label>
		{#if error}<p role="alert"><strong>{error}</strong></p>{/if}
		{#if message}<p role="status">{message}</p>{/if}

		{#if rows.length}
			<p>{valid.length} baris sah, {rows.length - valid.length} bermasalah.</p>
			<div class="table-wrap">
				<table class="table">
					<caption class="sr-only">Pratinjau impor</caption>
					<thead>
						<tr>
							<th scope="col">Baris</th>
							<th scope="col">Jenis</th>
							<th scope="col">Nama</th>
							<th scope="col">Keterangan</th>
						</tr>
					</thead>
					<tbody>
						{#each visible as row (row.point.id)}
							<tr>
								<td>{row.line}</td>
								<td>{typeLabels[row.point.type] ?? row.point.type}</td>
								<td>{row.point.name}</td>
								<td>
									{#if row.error}<strong>{row.error}</strong>
									{:else}
										{[unsafe(row) && 'Posko di zona bahaya', duplicate(row) && 'Mungkin ganda']
											.filter(Boolean)
											.join('; ') || 'Siap'}
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<Pager bind:page={pageNumber} {pages} />
			{#if risky}
				<label class="check">
					<input type="checkbox" bind:checked={zoneChecked} />
					{risky} posko berada di zona bahaya resmi. Yakin diimpor?
				</label>
			{/if}
			<button
				type="button"
				class="btn"
				disabled={busy || !valid.length || (!!risky && !zoneChecked)}
				onclick={importRows}
			>
				Impor {valid.length} baris
			</button>
		{/if}
	</div>
</details>

<style>
	summary {
		min-height: var(--tap);
		display: flex;
		align-items: center;
		font-weight: 800;
		cursor: pointer;
	}
</style>
