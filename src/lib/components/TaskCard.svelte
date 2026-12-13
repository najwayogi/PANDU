<script lang="ts">
	import type { LocationState, MapPoint } from '#lib/api/types.ts';
	import SyncChip from '#lib/components/SyncChip.svelte';
	import { krbLabels } from '#lib/data/peta-contoh.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { tugas } from '#lib/stores/tugas.svelte.ts';
	import { locationStateLabels } from '#lib/utils/dasbor.ts';
	import { totalFor } from '#lib/utils/evakuasi.ts';
	import { formatDateTime } from '#lib/utils/time.ts';
	import { COUNT_MAX } from '#lib/utils/titik.ts';

	let { point }: { point: MapPoint } = $props();

	let amount = $state<number | null>(null);
	let occupancy = $state<number | null>(null);
	let error = $state('');

	const shelter = $derived(point.type === 'posko');
	const total = $derived(totalFor(tugas.events, point.id));
	const last = $derived(
		tugas.events
			.filter((event) => event.locationId === point.id)
			.sort((a, b) => (a.serverAt ?? a.capturedAt).localeCompare(b.serverAt ?? b.capturedAt))
			.at(-1)
	);
	const status = $derived(tugas.statuses.get(point.id));
	const pending = $derived(
		last?.syncState === 'pending' || !!status?.pending || point.syncState === 'pending'
	);
	const mine = $derived(session.current?.username.toLowerCase());
	const states = Object.entries(locationStateLabels) as [LocationState, string][];

	async function run(action: () => Promise<unknown>) {
		error = '';
		try {
			await action();
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Gagal menyimpan.';
		}
	}

	function record(sign: 1 | -1) {
		const value = amount;
		if (!value || !Number.isInteger(value) || value < 1 || value > COUNT_MAX) {
			error = 'Isi jumlah dengan angka bulat 1 atau lebih.';
			return;
		}
		if (sign < 0 && value > total) {
			error = `Tidak bisa mengurangi lebih dari ${total}.`;
			return;
		}
		amount = null;
		void run(() => tugas.record(point.id, sign * value));
	}

	function saveOccupancy(event: SubmitEvent) {
		event.preventDefault();
		const value = occupancy;
		if (value === null || !Number.isInteger(value) || value < 0 || value > COUNT_MAX) {
			error = 'Isi keterisian dengan angka bulat 0 atau lebih.';
			return;
		}
		occupancy = null;
		void run(() => titik.update(point, { occupancy: value }));
	}
</script>

<article class="card" aria-label={point.name}>
	<h3>{point.name}</h3>
	<p class="row">
		<span class="chip">{point.zonaKRB ? krbLabels[point.zonaKRB] : 'Di luar zona'}</span>
		<SyncChip status={pending ? 'pending' : 'synced'} />
	</p>

	{#if error}<p role="alert"><strong>{error}</strong></p>{/if}

	{#if shelter}
		<p><strong>{point.occupancy ?? '?'}</strong> terisi dari kapasitas {point.capacity ?? '?'}</p>
		<form class="stack" novalidate onsubmit={saveOccupancy}>
			<label class="field">
				Keterisian sekarang
				<input type="number" inputmode="numeric" min="0" bind:value={occupancy} />
			</label>
			<button type="submit" class="btn">Simpan keterisian</button>
		</form>
		<p class="muted">Terakhir diubah: {point.updatedBy ?? 'belum ada'}, {formatDateTime(point.updatedAt)}</p>
	{:else}
		<p>
			<strong>{total}</strong> sudah dievakuasi{point.estimatedTotal
				? ` dari perkiraan ${point.estimatedTotal}`
				: ''}
		</p>
		<label class="field">
			Jumlah orang
			<input type="number" inputmode="numeric" min="1" bind:value={amount} />
		</label>
		<div class="pair">
			<button type="button" class="btn btn-secondary" onclick={() => record(-1)}>− Kurangi</button>
			<button type="button" class="btn" onclick={() => record(1)}>+ Tambah</button>
		</div>
		<p class="muted">
			{last
				? `Terakhir diisi: ${last.byUserId === mine ? 'Anda' : 'petugas lain'}, dicatat di lapangan ${formatDateTime(last.capturedAt)}`
				: 'Belum ada catatan.'}
		</p>
	{/if}

	<fieldset>
		<legend>Status lokasi</legend>
		<div class="pair">
			{#each states as [value, label] (value)}
				<button
					type="button"
					class={['btn', (status?.status ?? 'belum_dicek') !== value && 'btn-secondary']}
					aria-pressed={(status?.status ?? 'belum_dicek') === value}
					onclick={() => run(() => tugas.setStatus(point.id, value))}
				>
					{label}
				</button>
			{/each}
		</div>
	</fieldset>
	{#if status}
		<p class="muted">Diisi {status.updatedBy}, {formatDateTime(status.updatedAt)}</p>
	{/if}
</article>

<style>
	article {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.row {
		justify-content: flex-start;
		flex-wrap: wrap;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
	}
	legend {
		margin-bottom: 8px;
		font-weight: 700;
	}
</style>
