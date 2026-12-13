<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { rankShelters } from '#lib/api/client.ts';
	import AttributionFooter from '#lib/components/AttributionFooter.svelte';
	import CompassWidget from '#lib/components/CompassWidget.svelte';
	import MapLegend from '#lib/components/MapLegend.svelte';
	import MapView from '#lib/components/MapView.svelte';
	import { fieldDataLabel, pointTitle, toArea, toMarker, typeIcons } from '#lib/components/point-meta.ts';
	import OfflineMapPanel from '#lib/components/OfflineMapPanel.svelte';
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { location } from '#lib/stores/location.svelte.ts';
	import { offlineMap } from '#lib/stores/offline-map.svelte.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { network } from '#lib/stores/online.svelte.ts';
	import { warga } from '#lib/stores/warga.svelte.ts';
	import { bearing, directionName, formatDistance } from '#lib/utils/geo.ts';
	import { formatDateTime } from '#lib/utils/time.ts';
	import Construction from '~icons/lucide/construction';
	import Tent from '~icons/lucide/tent';
	import TriangleAlert from '~icons/lucide/triangle-alert';
	import { onMount, untrack } from 'svelte';

	const position = $derived(location.outOfArea ? null : location.position);
	const targetId = $derived(page.url.searchParams.get('pos'));
	const target = $derived(warga.shelters?.find((item) => item.id === targetId) ?? null);
	const ranked = $derived(
		position && warga.shelters ? rankShelters(warga.shelters, position, warga.shelters.length) : []
	);
	// Tanpa lokasi, daftar tetap tampil tetapi tanpa jarak.
	const listed = $derived<{ id: string; name: string; distanceKm?: number }[]>(
		position ? ranked : (warga.shelters ?? [])
	);
	const targetInfo = $derived(ranked.find((item) => item.id === targetId) ?? null);

	// Data lapangan: hanya yang sudah diverifikasi operator; pos yang sudah terdaftar tidak diulang.
	const field = $derived(
		titik.role === 'warga'
			? titik.points.filter(
					(point) =>
						point.status === 'aktif' &&
						point.type !== 'area_kritis' &&
						!warga.shelters?.some((shelter) => shelter.id === point.id)
				)
			: []
	);
	const reports = $derived(
		field.filter((point) => point.type === 'hambatan' || point.source !== 'operator')
	);

	onMount(() => {
		const timer = setInterval(() => {
			if (document.visibilityState === 'visible') void titik.open('warga');
		}, 30_000);
		return () => clearInterval(timer);
	});

	$effect(() => {
		void network.online;
		untrack(() => void titik.open('warga'));
	});

	function select(id: string | null) {
		void goto(id ? `/peta?pos=${encodeURIComponent(id)}` : '/peta', {
			replace: true,
			reset: false
		});
	}
</script>

<svelte:head>
	<title>Peta — PANDU</title>
</svelte:head>

<div class="stack">
	<h2 class="sr-only">Peta evakuasi</h2>

	{#if !network.online}
		<p class="card-inner saved" role="status">
			{#if offlineMap.downloadedAt}
				Data per {formatDateTime(offlineMap.downloadedAt)}.
				{#if offlineMap.isExpired(clock.now)}<strong>Peta kedaluwarsa.</strong>{/if}
			{:else}
				Peta offline belum diunduh. Hanya zona dan pos tersimpan yang tampil.
			{/if}
		</p>
	{/if}

	<div class="big-map">
		<MapView
			{position}
			shelters={warga.shelters ?? []}
			{target}
			onshelter={select}
			points={field.map((point) => toMarker(point))}
			areas={field.filter((point) => point.type === 'hambatan').map(toArea)}
		/>
	</div>

	<a class="btn btn-secondary btn-block" href="/lapor">
		<Construction width="20" height="20" aria-hidden="true" />
		Laporkan hambatan
	</a>

	{#if reports.length}
		<section class="card" aria-labelledby="field-title">
			<h2 id="field-title">Data lapangan</h2>
			<p class="muted">Bukan zona bahaya dan bukan status resmi MAGMA.</p>
			<ul>
				{#each reports as point (point.id)}
					{@const Icon = typeIcons[point.type]}
					<li class="card-inner field">
						<Icon width="20" height="20" aria-hidden="true" />
						<div>
							<p class="name">{pointTitle(point)}</p>
							<p class="muted">{fieldDataLabel(point)}</p>
						</div>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if target}
		<section class="card direction" aria-labelledby="direction-title">
			<h2 id="direction-title">Arah ke pos</h2>
			<p class="name">{target.name}</p>
			{#if position && targetInfo}
				<p class="big">
					{directionName(bearing(position, target))} · {formatDistance(targetInfo.distanceKm)}
					<span class="muted">(garis lurus)</span>
				</p>
			{:else}
				<p class="muted">Aktifkan lokasi atau pilih desa untuk melihat arah.</p>
			{/if}
			<p class="warning">
				<TriangleAlert width="20" height="20" aria-hidden="true" />
				<span>
					Garis ini hanya menunjukkan arah, <strong>bukan rute jalan</strong>, dan bisa memotong
					zona bahaya. Ikuti jalur evakuasi resmi dan arahan petugas.
				</span>
			</p>
			<button type="button" class="btn btn-secondary btn-block" onclick={() => select(null)}>
				Hapus arah
			</button>
		</section>
	{/if}

	<section class="card" aria-labelledby="list-title">
		<h2 id="list-title">Pos pengungsian</h2>
		{#if !position}
			<button
				type="button"
				class="btn btn-secondary btn-block enable"
				onclick={() => (location.pickerOpen = true)}
			>
				Atur lokasi untuk melihat jarak
			</button>
		{/if}
		<ul>
			{#each listed as shelter (shelter.id)}
				<li>
					<button
						type="button"
						aria-pressed={shelter.id === targetId}
						onclick={() => select(shelter.id)}
					>
						<Tent width="20" height="20" aria-hidden="true" />
						<span class="shelter-name">{shelter.name}</span>
						{#if shelter.distanceKm !== undefined}
							<span class="muted">{formatDistance(shelter.distanceKm)}</span>
						{/if}
					</button>
				</li>
			{:else}
				<li class="muted">{warga.sheltersError || 'Memuat daftar pos…'}</li>
			{/each}
		</ul>
	</section>

	<MapLegend />
	<CompassWidget {position} target={target ?? ranked[0] ?? null} />
	<OfflineMapPanel />
	<AttributionFooter updatedAt={warga.status?.updatedAt ?? null} />
</div>

<style>
	.big-map {
		height: clamp(340px, 58dvh, 620px);
		border: 1px solid var(--border);
		border-radius: var(--radius-inner);
		overflow: hidden;
	}
	.saved {
		font-weight: 600;
	}
	.field {
		display: flex;
		gap: 10px;
	}
	.direction {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.name {
		font-weight: 700;
	}
	.big {
		font-size: 1.375rem;
		font-weight: 800;
	}
	.warning {
		display: flex;
		gap: 10px;
		padding: 10px 12px;
		border: 2px solid var(--text);
		border-radius: var(--radius-inner);
	}
	.enable {
		margin-top: 10px;
	}
	ul {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin: 10px 0 0;
		padding: 0;
		list-style: none;
	}
	li button {
		display: flex;
		align-items: center;
		gap: 10px;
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
		border: 2px solid var(--map-user);
	}
	.shelter-name {
		flex: 1;
	}
</style>
