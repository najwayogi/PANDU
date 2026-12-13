<script lang="ts">
	import { archivePoint } from '#lib/api/client.ts';
	import { ApiError, type MapPoint } from '#lib/api/types.ts';
	import { fieldDataLabel, pointTitle, sourceLabels, statusLabels } from '#lib/components/point-meta.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { formatDateTime } from '#lib/utils/time.ts';
	import { COUNT_MAX, hambatanLabels, NOTE_MAX } from '#lib/utils/titik.ts';

	let {
		point,
		onclose,
		onnavigate
	}: { point: MapPoint; onclose: (message?: string) => void; onnavigate?: () => void } = $props();

	const operator = $derived(titik.role === 'operator');
	const active = $derived(point.status === 'aktif' && point.syncState !== 'pending');

	let capacity = $state<number | null>(null);
	let occupancy = $state<number | null>(null);
	let name = $state('');
	let note = $state('');
	let error = $state('');
	let confirming = $state(false);
	let busy = $state(false);

	// Isi ulang hanya saat titik lain dipilih atau datanya berubah versi.
	$effect(() => {
		void `${point.id}:${point.version}`;
		capacity = point.capacity ?? null;
		occupancy = point.occupancy ?? null;
		name = point.name;
		note = '';
		error = '';
		confirming = false;
	});

	async function run(action: () => Promise<unknown>, message: string) {
		if (busy) return;
		busy = true;
		error = '';
		try {
			await action();
			onclose(message);
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Gagal menyimpan.';
			if (cause instanceof ApiError && cause.code === 'conflict') await titik.reload();
		} finally {
			busy = false;
		}
	}

	function saveCounts(event: SubmitEvent) {
		event.preventDefault();
		const values = [capacity, occupancy].filter((v) => v !== null);
		if (!values.length || values.some((v) => !Number.isInteger(v) || v < 0 || v > COUNT_MAX)) {
			error = 'Isi kapasitas atau keterisian dengan angka bulat 0 atau lebih.';
			return;
		}
		void run(
			() =>
				titik.update(point, {
					capacity: capacity ?? undefined,
					occupancy: occupancy ?? undefined
				}),
			'Angka posko masuk antrean kirim.'
		);
	}

	function proposeName() {
		const value = name.trim();
		if (value.length < 2 || value === point.name) {
			error = 'Ubah nama dulu (minimal 2 huruf).';
			return;
		}
		void run(
			() =>
				titik.propose(
					{ targetId: point.id, action: 'ubah', changes: { name: value } },
					note.trim() || undefined
				),
			'Usulan perubahan masuk antrean.'
		);
	}

	const proposeRemoval = () =>
		run(
			() => titik.propose({ targetId: point.id, action: 'hapus' }, note.trim() || undefined),
			'Usulan hapus masuk antrean.'
		);

	const archive = () =>
		run(async () => {
			await archivePoint(point.id, point.version);
			await titik.sync();
		}, 'Titik diarsipkan.');
</script>

<section class="card" aria-labelledby="detail-title">
	<h3 id="detail-title">{pointTitle(point)}</h3>
	<p class="chips">
		<span class="chip">{statusLabels[point.status]}</span>
		<span class="chip">Sumber: {sourceLabels[point.source]}</span>
		{#if point.syncState === 'pending'}<span class="chip">Belum tersinkron</span>{/if}
	</p>
	<dl>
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
		<dt>Diperbarui</dt>
		<dd>{formatDateTime(point.updatedAt)}{point.updatedBy ? ` oleh ${point.updatedBy}` : ''}</dd>
	</dl>
	{#if active && point.source !== 'operator'}
		<p class="muted">{fieldDataLabel(point)}</p>
	{/if}

	{#if onnavigate && point.status === 'aktif' && point.type !== 'hambatan'}
		<button type="button" class="btn" onclick={onnavigate}>Jadikan tujuan</button>
	{/if}

	{#if active && !operator && point.type === 'posko'}
		<form onsubmit={saveCounts} novalidate>
			<label for="detail-capacity">Kapasitas (orang)</label>
			<input id="detail-capacity" type="number" inputmode="numeric" min="0" bind:value={capacity} />
			<label for="detail-occupancy">Sudah terisi (orang)</label>
			<input id="detail-occupancy" type="number" inputmode="numeric" min="0" bind:value={occupancy} />
			<button type="submit" class="btn" disabled={busy}>Simpan angka posko</button>
		</form>
	{/if}

	{#if active && !operator}
		<details>
			<summary>Usulkan perubahan</summary>
			<div class="group">
				<label for="detail-name">Nama baru</label>
				<input id="detail-name" maxlength="60" bind:value={name} />
				<label for="detail-note">Alasan (boleh kosong)</label>
				<input id="detail-note" maxlength={NOTE_MAX} bind:value={note} />
				<button type="button" class="btn btn-secondary" disabled={busy} onclick={proposeName}>
					Usul ubah nama
				</button>
				<button type="button" class="btn btn-secondary" disabled={busy} onclick={proposeRemoval}>
					Usul hapus
				</button>
			</div>
		</details>
	{/if}

	{#if active && operator}
		{#if confirming}
			<div class="group" role="alertdialog" aria-label="Konfirmasi arsip">
				<p><strong>Arsipkan titik ini?</strong> Titik hilang dari peta, datanya tetap disimpan.</p>
				<button type="button" class="btn" disabled={busy} onclick={archive}>Ya, arsipkan</button>
				<button type="button" class="btn btn-secondary" onclick={() => (confirming = false)}>
					Batal
				</button>
			</div>
		{:else}
			<button type="button" class="btn btn-secondary" onclick={() => (confirming = true)}>
				Arsipkan
			</button>
		{/if}
	{/if}

	{#if error}<p role="alert"><strong>{error}</strong></p>{/if}
	<button type="button" class="btn btn-secondary" onclick={() => onclose()}>Tutup</button>
</section>

<style>
	section,
	form,
	.group {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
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
	input {
		width: 100%;
	}
	summary {
		display: flex;
		align-items: center;
		min-height: var(--tap);
		font-weight: 700;
		cursor: pointer;
	}
</style>
