<script lang="ts">
	import { onMount } from 'svelte';
	import { verifyPoint } from '#lib/api/client.ts';
	import { config } from '#lib/api/config.ts';
	import { ApiError, type MapPoint, type VerifyAction } from '#lib/api/types.ts';
	import MapView from '#lib/components/MapView.svelte';
	import { pointTitle, sourceLabels, toArea, toMarker } from '#lib/components/point-meta.ts';
	import { krbLabels, rings } from '#lib/data/peta-contoh.ts';
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { dasbor } from '#lib/stores/dasbor.svelte.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { distanceKm, formatDistance } from '#lib/utils/geo.ts';
	import { zoneAt } from '#lib/utils/poligon.ts';
	import { ageMinutes, formatDateTime } from '#lib/utils/time.ts';
	import { findDuplicates, hambatanLabels, NOTE_MAX } from '#lib/utils/titik.ts';

	interface Props {
		/** Salinan saat dibuka: versinya dipakai untuk mendeteksi perubahan di server. */
		point: MapPoint;
		onclose: (message?: string) => void;
	}

	let { point, onclose }: Props = $props();

	let reason = $state('');
	let mergeIntoId = $state('');
	let hours = $state<number | null>(dasbor.settings?.reportHours ?? 24);
	let zoneChecked = $state(false);
	let error = $state('');
	let conflict = $state(false);
	let busy = $state(false);
	let heading: HTMLHeadingElement;

	const target = $derived(titik.points.find((item) => item.id === point.proposal?.targetId) ?? null);
	const expires = $derived(
		point.type === 'hambatan' && (point.source === 'warga' || point.source === 'sms')
	);
	const zone = $derived(zoneAt(point, rings));
	const unsafe = $derived(point.type === 'posko' && !point.proposal && !!zone && zone >= 2);
	const candidates = $derived(
		point.proposal
			? []
			: titik.points
					.filter(
						(item) =>
							item.id !== point.id &&
							item.type === point.type &&
							!item.proposal &&
							(item.status === 'aktif' || item.status === 'menunggu')
					)
					.map((item) => ({ item, km: distanceKm(point, item) }))
					.sort((a, b) => a.km - b.km)
					.slice(0, 20)
	);
	const near = $derived(
		point.proposal ? [] : findDuplicates(titik.points, point, config.duplicateRadiusM)
	);
	const age = $derived(Math.floor(ageMinutes(point.createdAt, clock.now)));

	onMount(() => {
		heading.scrollIntoView({ block: 'nearest' });
		heading.focus({ preventScroll: true });
	});

	async function decide(action: VerifyAction) {
		if (busy) return;
		error = '';
		if (action === 'reject' && !reason.trim()) {
			error = 'Alasan penolakan wajib diisi.';
			return;
		}
		if (action === 'merge' && !mergeIntoId) {
			error = 'Pilih titik tujuan gabung.';
			return;
		}
		if (action === 'approve' && unsafe && !zoneChecked) {
			error = 'Centang konfirmasi zona bahaya sebelum menyetujui.';
			return;
		}
		busy = true;
		try {
			await verifyPoint(point.id, action, {
				ifVersion: point.version,
				reason: action === 'reject' ? reason.trim() : undefined,
				mergeIntoId: action === 'merge' ? mergeIntoId : undefined,
				expiresInHours: action === 'approve' && expires ? (hours ?? undefined) : undefined
			});
			await titik.sync();
			onclose(
				action === 'approve' ? 'Disetujui.' : action === 'reject' ? 'Ditolak.' : 'Digabungkan.'
			);
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Gagal menyimpan keputusan.';
			conflict = cause instanceof ApiError && cause.code === 'conflict';
		} finally {
			busy = false;
		}
	}

	async function reload() {
		await titik.reload();
		onclose('Data dimuat ulang.');
	}
</script>

<section class="card" aria-labelledby="review-title">
	<h3 id="review-title" tabindex="-1" bind:this={heading}>{pointTitle(point)}</h3>

	<div class="mini">
		<MapView
			compact
			focus={point}
			points={[toMarker(point)]}
			areas={point.type === 'hambatan' ? [toArea(point)] : []}
		/>
	</div>

	<dl>
		<dt>Sumber</dt>
		<dd>{sourceLabels[point.source]}</dd>
		<dt>Umur laporan</dt>
		<dd>{age} menit (masuk {formatDateTime(point.createdAt)})</dd>
		{#if point.capturedAt}
			<dt>Dicatat di lapangan</dt>
			<dd>pukul {formatDateTime(point.capturedAt)} (jam perangkat)</dd>
		{/if}
		<dt>Jumlah laporan</dt>
		<dd>{point.reportCount ?? 1}</dd>
		<dt>Koordinat</dt>
		<dd>{point.lat.toFixed(5)}, {point.lng.toFixed(5)}{zone ? ` (${krbLabels[zone]}, ilustrasi)` : ''}</dd>
		{#if point.hambatanKind}
			<dt>Hambatan</dt>
			<dd>{hambatanLabels[point.hambatanKind]}, radius {point.radiusM} m</dd>
		{/if}
		{#if point.capacity !== undefined || point.occupancy !== undefined}
			<dt>Terisi / kapasitas</dt>
			<dd>{point.occupancy ?? '?'} / {point.capacity ?? '?'}</dd>
		{/if}
		{#if point.estimatedTotal !== undefined}
			<dt>Perkiraan penghuni</dt>
			<dd>{point.estimatedTotal}</dd>
		{/if}
		{#if point.note}
			<dt>Catatan</dt>
			<dd>{point.note}</dd>
		{/if}
		{#if point.proposal}
			<dt>Usulan</dt>
			<dd>
				{#if point.proposal.action === 'hapus'}
					Arsipkan "{target?.name ?? 'titik tidak ditemukan'}".
				{:else}
					"{target?.name ?? '?'}" diubah menjadi "{point.name}".
				{/if}
			</dd>
		{/if}
	</dl>

	{#if near.length}
		<p class="warn" role="status">
			<strong>Mungkin ganda:</strong>
			{near.map((item) => item.name).join(', ')} berada dalam {config.duplicateRadiusM} m.
		</p>
	{/if}

	{#if expires}
		<label for="review-hours">Berlaku (jam)</label>
		<input id="review-hours" type="number" inputmode="numeric" min="1" max="720" bind:value={hours} />
	{/if}
	{#if unsafe && zone}
		<label class="check">
			<input type="checkbox" bind:checked={zoneChecked} />
			Posko ini berada di zona bahaya ({krbLabels[zone]}). Saya yakin menyetujuinya.
		</label>
	{/if}
	<button type="button" class="btn" disabled={busy || conflict} onclick={() => decide('approve')}>
		Setujui
	</button>

	<label for="review-reason">Alasan penolakan (wajib bila ditolak)</label>
	<input id="review-reason" maxlength={NOTE_MAX} bind:value={reason} />
	<button
		type="button"
		class="btn btn-secondary"
		disabled={busy || conflict}
		onclick={() => decide('reject')}
	>
		Tolak
	</button>

	{#if candidates.length}
		<label for="review-merge">Gabung dengan titik yang ada</label>
		<select id="review-merge" bind:value={mergeIntoId}>
			<option value="">Pilih titik</option>
			{#each candidates as { item, km } (item.id)}
				<option value={item.id}>
					{item.name} ({formatDistance(km)}{item.status === 'menunggu' ? ', belum diverifikasi' : ''})
				</option>
			{/each}
		</select>
		<button
			type="button"
			class="btn btn-secondary"
			disabled={busy || conflict}
			onclick={() => decide('merge')}
		>
			Gabung
		</button>
	{/if}

	{#if error}<p class="warn" role="alert"><strong>{error}</strong></p>{/if}
	{#if conflict}
		<button type="button" class="btn" onclick={reload}>Muat ulang</button>
	{/if}
	<button type="button" class="btn btn-secondary" onclick={() => onclose()}>Tutup</button>
</section>

<style>
	section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	h3 {
		overflow-wrap: anywhere;
	}
	.mini {
		height: 220px;
		border: 1px solid var(--border);
		border-radius: var(--radius-inner);
		overflow: hidden;
	}
	dl {
		margin: 0;
	}
	dt {
		font-weight: 700;
	}
	dd {
		margin: 0 0 4px;
		overflow-wrap: anywhere;
	}
	label {
		font-weight: 700;
	}
	input:not([type='checkbox']),
	select {
		width: 100%;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: var(--tap);
	}
	.check input {
		width: 22px;
		height: 22px;
		flex: none;
	}
	.warn {
		padding: 10px 12px;
		border: 2px solid var(--text);
		border-radius: var(--radius-inner);
	}
</style>
