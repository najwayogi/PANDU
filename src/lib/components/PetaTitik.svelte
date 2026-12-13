<script lang="ts">
	import type { Snippet } from 'svelte';
	import type {
		LatLng,
		MapPoint,
		PointSource,
		PointStatus,
		PointType,
		Shelter
	} from '#lib/api/types.ts';
	import DetailTitik from '#lib/components/DetailTitik.svelte';
	import MapLegend from '#lib/components/MapLegend.svelte';
	import type MapView from '#lib/components/MapView.svelte';
	import Pager from '#lib/components/Pager.svelte';
	import {
		pointTitle,
		sourceLabels,
		statusLabels,
		toArea,
		toMarker,
		typeIcons,
		typeLabels
	} from '#lib/components/point-meta.ts';
	import PetaPilih from '#lib/components/PetaPilih.svelte';
	import TambahTitikForm from '#lib/components/TambahTitikForm.svelte';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { describeAction } from '#lib/utils/antrean.ts';
	import { pointTypes } from '#lib/utils/titik.ts';
	import MapPinPlus from '~icons/lucide/map-pin-plus';

	interface Props {
		shelters?: Omit<Shelter, 'distanceKm'>[];
		/** Penanda lain di luar data titik (fasilitas). */
		extra?: NonNullable<Parameters<typeof MapView>[1]['points']>;
		children?: Snippet;
	}

	let { shelters = [], extra = [], children }: Props = $props();

	let picking = $state(false);
	let draft = $state.raw<LatLng | null>(null);
	let selectedId = $state('');
	let type = $state<PointType | ''>('');
	let status = $state<PointStatus | ''>('');
	let source = $state<PointSource | ''>('');
	let pageNumber = $state(0);
	let message = $state('');

	const listed = $derived(
		titik.points.filter(
			(point) =>
				(point.status === 'aktif' || point.status === 'menunggu') &&
				(!type || point.type === type) &&
				(!status || point.status === status) &&
				(!source || point.source === source)
		)
	);
	const pages = $derived(Math.max(1, Math.ceil(listed.length / 20)));
	const current = $derived(Math.min(pageNumber, pages - 1));
	const rows = $derived(listed.slice(current * 20, (current + 1) * 20));
	const selected = $derived(titik.points.find((point) => point.id === selectedId) ?? null);
	// Pos yang sudah punya penanda pos pengungsian tidak digambar dua kali.
	const markers = $derived([
		...extra,
		...listed
			.filter((point) => !shelters.some((shelter) => shelter.id === point.id))
			.map((point) => toMarker(point, () => select(point)))
	]);
	const areas = $derived(listed.filter((point) => point.type === 'hambatan').map(toArea));

	function select(point: MapPoint) {
		picking = false;
		draft = null;
		message = '';
		selectedId = point.id;
	}

	function startAdd() {
		selectedId = '';
		message = '';
		draft = null;
		picking = true;
	}

	function picked(at: LatLng) {
		draft = at;
		picking = false;
	}

	function close(text = '') {
		picking = false;
		draft = null;
		selectedId = '';
		message = text;
	}
</script>

<div class="layout">
	<div class="stack">
		<PetaPilih
			{picking}
			height="clamp(340px, 52dvh, 640px)"
			{shelters}
			points={markers}
			{areas}
			{draft}
			ondraftmove={picked}
			onpick={picked}
			oncancel={() => (picking = false)}
			onshelter={(id) => {
				const point = titik.points.find((item) => item.id === id);
				if (point) select(point);
			}}
		/>
		{#if !picking}
			<button type="button" class="btn" onclick={startAdd}>
				<MapPinPlus width="20" height="20" aria-hidden="true" />
				Tambah titik
			</button>
		{/if}
	</div>

	<div class="stack">
		{#if message}<p class="card-inner" role="status">{message}</p>{/if}
		{#if titik.result}<p class="card-inner" role="status">Hasil kirim: {titik.result}.</p>{/if}
		{#if titik.error}<p class="card-inner" role="alert">{titik.error} Menampilkan data tersimpan.</p>{/if}

		{#if draft}
			<!-- Disembunyikan, bukan dibongkar, agar isian tidak hilang saat lokasi diubah. -->
			<div hidden={picking}>
				<TambahTitikForm
					at={draft}
					existing={titik.points}
					onrelocate={() => (picking = true)}
					onclose={close}
				/>
			</div>
		{:else if selected}
			<DetailTitik point={selected} onclose={close} />
		{/if}

		{#if titik.role === 'petugas' && titik.failed.length}
			<section class="card" aria-labelledby="failed-title">
				<h3 id="failed-title">Gagal dikirim</h3>
				<ul>
					{#each titik.failed as item (item.id)}
						<li class="card-inner failed">
							<span>
								{describeAction(item.action)}.
								{item.error?.message}
							</span>
							<button type="button" class="btn btn-secondary" onclick={() => titik.discard(item.id)}>
								Buang
							</button>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		<MapLegend officer />

		<section class="card" aria-labelledby="points-title">
			<h3 id="points-title">Daftar titik</h3>
			<div class="filters">
				<label>
					Jenis
					<select bind:value={type}>
						<option value="">Semua</option>
						{#each pointTypes as value (value)}
							<option {value}>{typeLabels[value]}</option>
						{/each}
					</select>
				</label>
				<label>
					Status
					<select bind:value={status}>
						<option value="">Semua</option>
						<option value="aktif">{statusLabels.aktif}</option>
						<option value="menunggu">{statusLabels.menunggu}</option>
					</select>
				</label>
				<label>
					Sumber
					<select bind:value={source}>
						<option value="">Semua</option>
						{#each Object.entries(sourceLabels) as [value, label] (value)}
							<option {value}>{label}</option>
						{/each}
					</select>
				</label>
			</div>
			<ul>
				{#each rows as point (point.id)}
					{@const Icon = typeIcons[point.type]}
					<li>
						<button
							type="button"
							class="item"
							aria-pressed={point.id === selectedId}
							onclick={() => select(point)}
						>
							<Icon width="20" height="20" aria-hidden="true" />
							<span class="grow">{pointTitle(point)}</span>
							{#if point.status === 'menunggu'}<span class="chip">belum diverifikasi</span>{/if}
							{#if point.syncState === 'pending'}<span class="chip">Belum tersinkron</span>{/if}
						</button>
					</li>
				{:else}
					<li class="muted">Belum ada titik yang cocok.</li>
				{/each}
			</ul>
			<Pager bind:page={pageNumber} {pages} />
		</section>

		{@render children?.()}
	</div>
</div>

<style>
	.layout {
		display: flex;
		flex-direction: column;
		gap: var(--gap);
	}
	.filters {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		margin-top: 8px;
		font-weight: 700;
	}
	select {
		width: 100%;
	}
	ul {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin: 10px 0 0;
		padding: 0;
		list-style: none;
	}
	.item {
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
	.item[aria-pressed='true'] {
		border: 2px solid var(--text);
	}
	.grow {
		flex: 1;
		min-width: 120px;
	}
	.failed {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	@media (min-width: 1024px) {
		.layout {
			display: grid;
			grid-template-columns: minmax(0, 1fr) 340px;
			align-items: start;
		}
	}
</style>
