<script lang="ts">
	import type { EvacuationLocation } from '#lib/api/types.ts';
	import { krbLabels } from '#lib/data/peta-contoh.ts';
	import { MAX_COUNT, petugas } from '#lib/stores/petugas.svelte.ts';
	import { formatDateTime } from '#lib/utils/time.ts';
	import Minus from '~icons/lucide/minus';
	import Plus from '~icons/lucide/plus';
	import ProgressRing from './ProgressRing.svelte';
	import SyncChip from './SyncChip.svelte';

	let { location }: { location: EvacuationLocation } = $props();

	const uid = $props.id();
	const count = $derived(petugas.count(location.id));
	const extra = $derived(petugas.extra(location.id));
	const total = $derived(petugas.total(location));
	const last = $derived(petugas.lastEntry(location.id));
	const history = $derived(
		petugas.entries
			.filter((entry) => entry.locationId === location.id)
			.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
			.slice(0, 5)
	);

	let countError = $state('');
	let extraError = $state('');
	let totalError = $state('');

	/** Angka bulat 0..MAX_COUNT; selain itu `null`. */
	function parse(input: HTMLInputElement): number | null {
		const text = input.value.trim();
		const value = !input.validity.badInput && /^\d{1,6}$/.test(text) ? Number(text) : NaN;
		return value <= MAX_COUNT ? value : null;
	}

	const invalid = `Isi angka bulat 0 sampai ${MAX_COUNT.toLocaleString('id-ID')}.`;

	function changeCount(input: HTMLInputElement) {
		const value = parse(input);
		countError = value === null ? invalid : '';
		if (value !== null) petugas.addDelta(location.id, value - count);
		input.value = String(petugas.count(location.id));
	}

	function changeExtra(input: HTMLInputElement) {
		// Dikosongkan berarti tidak ada tambahan.
		const value = !input.validity.badInput && input.value === '' ? 0 : parse(input);
		extraError = value === null ? invalid : '';
		if (value !== null) petugas.addDelta(location.id, value - extra, 'tambahan-warga');
		input.value = String(petugas.extra(location.id) || '');
	}

	async function changeTotal(input: HTMLInputElement) {
		const value = parse(input);
		totalError = value ? await petugas.setTotal(location.id, value) : 'Isi angka 1 atau lebih.';
		if (totalError) input.value = String(location.estimatedTotal);
	}

	function step(delta: number) {
		countError = '';
		petugas.addDelta(location.id, delta);
	}
</script>

<article class="card" aria-labelledby="{uid}-name">
	<div class="head">
		<div>
			<h3 id="{uid}-name">{location.name}</h3>
			<span class="chip krb">{krbLabels[location.krb]}</span>
		</div>
		{#if total}
			<ProgressRing value={count / total} label="Progres evakuasi {location.name}" />
		{/if}
	</div>

	<p class="summary">
		<strong>{count}</strong> jiwa sudah dievakuasi
		<span class="muted">dari perkiraan {total}</span>
	</p>
	{#if extra}
		<p class="muted">Perkiraan awal {location.estimatedTotal} + tambahan {extra}.</p>
	{/if}

	<label for="{uid}-count">Sudah dievakuasi (jiwa)</label>
	<div class="stepper">
		<button
			type="button"
			class="btn btn-secondary"
			aria-label="Kurangi 1 di {location.name}"
			disabled={count === 0}
			onclick={() => step(-1)}
		>
			<Minus width="22" height="22" aria-hidden="true" />
		</button>
		<input
			id="{uid}-count"
			type="number"
			inputmode="numeric"
			min="0"
			max={MAX_COUNT}
			value={count}
			onchange={(event) => changeCount(event.currentTarget)}
		/>
		<button
			type="button"
			class="btn"
			aria-label="Tambah 1 di {location.name}"
			disabled={count >= MAX_COUNT}
			onclick={() => step(1)}
		>
			<Plus width="22" height="22" aria-hidden="true" />
		</button>
	</div>
	{#if countError}<p class="error" role="alert">{countError}</p>{/if}

	<label for="{uid}-extra">Tambahan warga (bila perkiraan kurang)</label>
	<input
		id="{uid}-extra"
		type="number"
		inputmode="numeric"
		min="0"
		max={MAX_COUNT}
		value={extra || ''}
		placeholder="0"
		onchange={(event) => changeExtra(event.currentTarget)}
	/>
	{#if extraError}<p class="error" role="alert">{extraError}</p>{/if}

	<details>
		<summary>Perbaiki perkiraan awal</summary>
		<label for="{uid}-total">Perkiraan awal (jiwa)</label>
		<input
			id="{uid}-total"
			type="number"
			inputmode="numeric"
			min="1"
			max={MAX_COUNT}
			value={location.estimatedTotal}
			onchange={(event) => changeTotal(event.currentTarget)}
		/>
		{#if totalError}<p class="error" role="alert">{totalError}</p>{/if}
	</details>

	{#if location.syncStatus === 'pending' && !last}
		<SyncChip status="pending" />
	{/if}
	{#if last}
		<div class="last">
			<p class="muted">Terakhir: {last.officer}, {formatDateTime(last.createdAt)}</p>
			<SyncChip
				status={location.syncStatus === 'pending' ||
				history.some((entry) => entry.syncStatus === 'pending')
					? 'pending'
					: 'synced'}
			/>
		</div>
		<details>
			<summary>Riwayat catatan</summary>
			<ul>
				{#each history as entry (entry.id)}
					<li>
						<strong>{entry.delta > 0 ? '+' : ''}{entry.delta}</strong>
						{#if entry.kind}tambahan warga{:else}dievakuasi{/if}
						· {entry.officer} · {formatDateTime(entry.createdAt)}
						{#if entry.syncStatus === 'pending'}· belum tersinkron{/if}
					</li>
				{/each}
			</ul>
		</details>
	{:else}
		<p class="muted">Belum ada catatan.</p>
	{/if}
</article>

<style>
	article {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-width: 0;
	}
	.head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
	}
	.krb {
		margin-top: 6px;
	}
	.summary strong {
		font-size: 1.625rem;
	}
	label {
		font-weight: 700;
		font-size: 0.875rem;
	}
	input {
		width: 100%;
		min-width: 0;
	}
	.stepper {
		display: flex;
		gap: 8px;
	}
	.stepper input {
		text-align: center;
		font-size: 1.25rem;
		font-weight: 800;
	}
	.stepper button {
		flex: none;
		width: var(--button-h);
		padding: 0;
	}
	.error {
		font-size: 0.875rem;
		font-weight: 700;
	}
	.last {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	summary {
		display: flex;
		align-items: center;
		min-height: var(--tap);
		font-weight: 700;
		cursor: pointer;
	}
	ul {
		margin: 0;
		padding-left: 18px;
		font-size: 0.875rem;
	}
</style>
