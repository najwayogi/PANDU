<script lang="ts">
	import type { MapPoint } from '#lib/api/types.ts';
	import { pointTitle, sourceLabels, typeIcons } from '#lib/components/point-meta.ts';
	import TinjauTitik from '#lib/components/TinjauTitik.svelte';
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { ageMinutes } from '#lib/utils/time.ts';

	const PER_PAGE = 20;

	let search = $state('');
	let pageNumber = $state(0);
	let selected = $state.raw<MapPoint | null>(null);
	let message = $state('');

	// Yang paling lama menunggu ditangani lebih dulu.
	const waiting = $derived(
		titik.points
			.filter((point) => point.status === 'menunggu')
			.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
	);
	const found = $derived(
		waiting.filter((point) => pointTitle(point).toLowerCase().includes(search.trim().toLowerCase()))
	);
	const pages = $derived(Math.max(1, Math.ceil(found.length / PER_PAGE)));
	const current = $derived(Math.min(pageNumber, pages - 1));
	const rows = $derived(found.slice(current * PER_PAGE, (current + 1) * PER_PAGE));

	function open(point: MapPoint) {
		message = '';
		selected = point;
	}

	function close(text = '') {
		selected = null;
		message = text;
	}
</script>

<svelte:head>
	<title>Verifikasi — PANDU Operator</title>
</svelte:head>

<div class="stack">
	<h2>Perlu diverifikasi ({waiting.length})</h2>
	{#if message}<p class="card-inner" role="status">{message}</p>{/if}
	{#if titik.error}<p class="card-inner" role="alert">{titik.error} Menampilkan data tersimpan.</p>{/if}

	<div class="layout" class:open={!!selected}>
		<section class="stack" aria-label="Antrean verifikasi">
			<label class="search">
				Cari
				<input type="search" bind:value={search} maxlength="60" />
			</label>
			<ul>
				{#each rows as point (point.id)}
					{@const Icon = typeIcons[point.type]}
					<li>
						<button
							type="button"
							aria-pressed={selected?.id === point.id}
							onclick={() => open(point)}
						>
							<Icon width="20" height="20" aria-hidden="true" />
							<span class="grow">{pointTitle(point)}</span>
							<span class="chip">{sourceLabels[point.source]}</span>
							<span class="muted">{Math.floor(ageMinutes(point.createdAt, clock.now))} menit lalu</span>
						</button>
					</li>
				{:else}
					<li class="card-inner">Tidak ada yang menunggu verifikasi.</li>
				{/each}
			</ul>
			{#if pages > 1}
				<div class="pager">
					<button
						type="button"
						class="btn btn-secondary"
						disabled={current === 0}
						onclick={() => (pageNumber = current - 1)}
					>
						Sebelumnya
					</button>
					<span>Halaman {current + 1} dari {pages}</span>
					<button
						type="button"
						class="btn btn-secondary"
						disabled={current === pages - 1}
						onclick={() => (pageNumber = current + 1)}
					>
						Berikutnya
					</button>
				</div>
			{/if}
		</section>

		{#if selected}
			<div class="drawer">
				{#key selected}
					<TinjauTitik point={selected} onclose={close} />
				{/key}
			</div>
		{/if}
	</div>
</div>

<style>
	.layout {
		display: flex;
		flex-direction: column;
		gap: var(--gap);
	}
	.drawer {
		order: -1;
	}
	ul {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li button {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		width: 100%;
		min-height: var(--button-h);
		padding: 8px 14px;
		border: 1px solid var(--border);
		border-radius: var(--radius-inner);
		background: var(--bg);
		text-align: left;
		cursor: pointer;
	}
	li button[aria-pressed='true'] {
		border: 2px solid var(--text);
	}
	.grow {
		flex: 1;
		min-width: 160px;
	}
	.search {
		font-weight: 700;
	}
	.search input {
		display: block;
		width: 100%;
	}
	.pager {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	@media (min-width: 1024px) {
		.layout.open {
			display: grid;
			grid-template-columns: minmax(0, 1fr) 380px;
			align-items: start;
		}
		.drawer {
			order: 0;
		}
	}
</style>
