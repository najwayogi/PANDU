<script lang="ts">
	import type { EvacuationPost } from '#lib/api/types.ts';
	import ProgressRing from '#lib/components/ProgressRing.svelte';
	import SyncChip from '#lib/components/SyncChip.svelte';
	import { MAX_COUNT, petugas } from '#lib/stores/petugas.svelte.ts';
	import { formatDateTime } from '#lib/utils/time.ts';
	import Minus from '~icons/lucide/minus';
	import Plus from '~icons/lucide/plus';
	import TriangleAlert from '~icons/lucide/triangle-alert';

	let { post }: { post: EvacuationPost } = $props();
	const uid = $props.id();

	const left = $derived(post.capacity === undefined ? undefined : post.capacity - post.occupancy);
	let occupancyError = $state('');
	let capacityError = $state('');

	function parse(input: HTMLInputElement, min: number): number | null {
		const text = input.value.trim();
		const value = !input.validity.badInput && /^\d{1,6}$/.test(text) ? Number(text) : NaN;
		return value >= min && value <= MAX_COUNT ? value : null;
	}

	const range = (min: number) =>
		`Isi angka bulat ${min} sampai ${MAX_COUNT.toLocaleString('id-ID')}.`;

	function changeOccupancy(input: HTMLInputElement) {
		const value = parse(input, 0);
		occupancyError = value === null ? range(0) : '';
		if (value === null) input.value = String(post.occupancy);
		else if (value !== post.occupancy) petugas.updatePost(post.id, { occupancy: value });
	}

	function changeCapacity(input: HTMLInputElement) {
		const value = parse(input, 1);
		capacityError = value === null ? range(1) : '';
		if (value === null) input.value = String(post.capacity ?? '');
		else if (value !== post.capacity) petugas.updatePost(post.id, { capacity: value });
	}

	const step = (delta: number) =>
		petugas.updatePost(post.id, { occupancy: post.occupancy + delta });
</script>

<article class="card" aria-labelledby="{uid}-name">
	<div class="head">
		<h3 id="{uid}-name">{post.name}</h3>
		{#if post.capacity}
			<ProgressRing value={post.occupancy / post.capacity} label="Keterisian {post.name}" />
		{/if}
	</div>

	<p class="summary">
		<strong>{post.occupancy}</strong> jiwa mengungsi
		<span class="muted">
			{post.capacity === undefined
				? '· kapasitas belum diisi'
				: `dari kapasitas ${post.capacity}`}
		</span>
	</p>
	{#if left !== undefined}
		<p class="left">
			{#if left > 0}
				Sisa {left} tempat.
			{:else}
				<TriangleAlert width="18" height="18" aria-hidden="true" />
				{left === 0 ? 'Penuh.' : `Melebihi kapasitas ${-left} jiwa.`}
			{/if}
		</p>
	{/if}

	<label for="{uid}-occupancy">Jumlah pengungsi saat ini</label>
	<div class="stepper">
		<button
			type="button"
			class="btn btn-secondary"
			aria-label="Kurangi 1 pengungsi di {post.name}"
			disabled={post.occupancy === 0}
			onclick={() => step(-1)}
		>
			<Minus width="22" height="22" aria-hidden="true" />
		</button>
		<input
			id="{uid}-occupancy"
			type="number"
			inputmode="numeric"
			min="0"
			max={MAX_COUNT}
			value={post.occupancy}
			onchange={(event) => changeOccupancy(event.currentTarget)}
		/>
		<button
			type="button"
			class="btn"
			aria-label="Tambah 1 pengungsi di {post.name}"
			disabled={post.occupancy >= MAX_COUNT}
			onclick={() => step(1)}
		>
			<Plus width="22" height="22" aria-hidden="true" />
		</button>
	</div>
	{#if occupancyError}<p class="error" role="alert">{occupancyError}</p>{/if}

	<label for="{uid}-capacity">Kapasitas maksimal (jiwa)</label>
	<input
		id="{uid}-capacity"
		type="number"
		inputmode="numeric"
		min="1"
		max={MAX_COUNT}
		value={post.capacity ?? ''}
		placeholder="Belum diisi"
		onchange={(event) => changeCapacity(event.currentTarget)}
	/>
	{#if capacityError}<p class="error" role="alert">{capacityError}</p>{/if}

	{#if post.updatedAt}
		<p class="last">
			<span class="muted">Terakhir: {post.updatedBy}, {formatDateTime(post.updatedAt)}</span>
			<SyncChip status={post.syncStatus ?? 'synced'} />
		</p>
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
	h3 {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.summary strong {
		font-size: 1.625rem;
	}
	.left {
		display: flex;
		align-items: center;
		gap: 6px;
		font-weight: 700;
	}
	label,
	.error {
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
	.last {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
</style>
