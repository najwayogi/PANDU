<script lang="ts">
	import { config } from '#lib/api/config.ts';
	import type { HambatanKind, LatLng } from '#lib/api/types.ts';
	import AttributionFooter from '#lib/components/AttributionFooter.svelte';
	import PetaPilih from '#lib/components/PetaPilih.svelte';
	import SmsReportButton from '#lib/components/SmsReportButton.svelte';
	import { desaList } from '#lib/data/desa.ts';
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { laporan } from '#lib/stores/laporan.svelte.ts';
	import { location } from '#lib/stores/location.svelte.ts';
	import { simulation } from '#lib/stores/simulasi.svelte.ts';
	import { warga } from '#lib/stores/warga.svelte.ts';
	import { validateReport } from '#lib/utils/lapor.ts';
	import { hambatanLabels, inBbox, NOTE_MAX } from '#lib/utils/titik.ts';
	import { untrack } from 'svelte';

	const kinds = Object.entries(hambatanLabels) as [HambatanKind, string][];

	let kind = $state<HambatanKind | undefined>();
	let note = $state('');
	/** Lokasi yang dipilih sendiri; `null` = ikuti GPS atau desa pilihan aplikasi. */
	let picked = $state<LatLng | null>(null);
	let desaId = $state('');
	/** Pusat peta; hanya berubah saat desa dipilih atau posisi pertama kali didapat. */
	let anchor = $state<LatLng | null>(null);
	let error = $state('');
	let saving = $state(false);
	let picking = $state(false);
	let sentId = $state('');

	const point = $derived(picked ?? location.position);
	const sent = $derived(laporan.items.find((item) => item.localId === sentId) ?? null);
	const source = $derived.by(() => {
		if (simulation.active) return 'Posisi demo (simulasi).';
		if (desaId) return 'Dari desa yang dipilih.';
		if (picked) return 'Ditentukan di peta.';
		if (!point) return 'Posisi belum didapat. Pilih desa, atau tandai di peta.';
		if (location.mode === 'manual') return 'Dari desa pilihan Anda.';
		return `Dari GPS (akurasi ±${Math.round(location.gps?.accuracy ?? 0)} m).`;
	});
	const sms = $derived(
		!simulation.active && kind && point && !validateReport({ hambatanKind: kind, ...point, note }, config.areaBbox)
			? {
					hambatanKind: kind,
					lat: point.lat,
					lng: point.lng,
					note,
					capturedAt: new Date(clock.now).toISOString()
				}
			: null
	);

	$effect(() => {
		const at = point;
		if (at && inBbox(at, config.areaBbox) && !untrack(() => anchor)) {
			anchor = { lat: at.lat, lng: at.lng };
		}
	});

	function move(at: LatLng) {
		picked = at;
		desaId = '';
		error = '';
	}

	function pick(at: LatLng) {
		move(at);
		picking = false;
	}

	function chooseDesa() {
		const desa = desaList.find((item) => item.id === desaId);
		picked = desa ? { lat: desa.lat, lng: desa.lng } : null;
		if (picked) anchor = picked;
		error = '';
	}

	function useGps() {
		picked = null;
		desaId = '';
		anchor = null;
		location.useGps();
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (picking) return;
		error = '';
		if (!kind) return void (error = 'Pilih jenis hambatan.');
		if (!point) return void (error = 'Tentukan lokasi hambatan.');
		if (simulation.active) {
			return void (error = 'Mode simulasi: laporan tidak dikirim. Akhiri simulasi dulu.');
		}
		saving = true;
		try {
			const report = await laporan.add({ hambatanKind: kind, lat: point.lat, lng: point.lng, note });
			sentId = report.localId;
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Laporan gagal disimpan.';
		} finally {
			saving = false;
		}
	}

	function reset() {
		kind = undefined;
		note = '';
		sentId = '';
		picking = false;
		picked = null;
		desaId = '';
	}
</script>

<svelte:head>
	<title>Laporkan hambatan — PANDU</title>
</svelte:head>

<div class="stack">
	<h2>Laporkan hambatan</h2>

	{#if sent}
		<section class="card group" aria-labelledby="done-title">
			<h3 id="done-title" role="status">
				{sent.state === 'menunggu_sinyal'
					? 'Tersimpan. Menunggu sinyal.'
					: 'Laporan terkirim. Menunggu pemeriksaan operator.'}
			</h3>
			<p class="muted">Belum tampil ke warga lain sebelum diverifikasi.</p>
			{#if sent.state === 'menunggu_sinyal'}
				<p class="muted">
					Laporan dikirim otomatis saat aplikasi terbuka dan tersambung. Bisa juga lewat SMS.
				</p>
				<SmsReportButton report={sent} />
			{/if}
			<a class="btn btn-block" href="/lapor/saya">Laporan saya</a>
			<button type="button" class="btn btn-secondary btn-block" onclick={reset}>
				Buat laporan lain
			</button>
		</section>
	{:else}
		<p class="muted">Tanpa nama, nomor, atau foto. Jangan mendekati bahaya untuk melapor.</p>
		<form class="stack" onsubmit={submit} novalidate>
			<fieldset class="card">
				<legend class="sr-only">Jenis hambatan</legend>
				<p class="title" aria-hidden="true">1. Apa hambatannya?</p>
				<div class="kinds">
					{#each kinds as [value, label] (value)}
						<label class="kind">
							<input type="radio" name="kind" {value} bind:group={kind} onchange={() => (error = '')} />
							<span>{label}</span>
						</label>
					{/each}
				</div>
			</fieldset>

			<section class="card group" aria-labelledby="place-title">
				<h3 id="place-title" class="title">2. Di mana?</h3>
				<PetaPilih
					{picking}
					height="320px"
					draft={point}
					focus={anchor}
					ondraftmove={move}
					onpick={pick}
					oncancel={() => (picking = false)}
				/>
				{#if !picking}
					<p class="muted" role="status">{source}{point ? ' Penanda bisa digeser.' : ''}</p>
					<button type="button" class="btn btn-block" onclick={() => (picking = true)}>
						Tandai lokasi di peta
					</button>
				{/if}
				<label for="report-desa" hidden={picking}>Atau pilih desa</label>
				<select id="report-desa" hidden={picking} bind:value={desaId} onchange={chooseDesa}>
					<option value="">Tidak memilih desa</option>
					{#each desaList as desa (desa.id)}
						<option value={desa.id}>{desa.name} — {desa.district}</option>
					{/each}
				</select>
				{#if !picking}
					<button type="button" class="btn btn-secondary btn-block" onclick={useGps}>
						Pakai GPS
					</button>
				{/if}
			</section>

			<section class="card group">
				<label class="title" for="report-note">3. Catatan (boleh kosong)</label>
				<textarea id="report-note" rows="2" maxlength={NOTE_MAX} bind:value={note}></textarea>
				<p class="muted">{note.length}/{NOTE_MAX}. Jangan tulis nama atau nomor telepon.</p>
			</section>

			{#if error}
				<p class="card-inner error" role="alert">{error}</p>
			{/if}
			<button type="submit" class="btn btn-block" disabled={saving || picking}>
				{saving ? 'Menyimpan…' : 'Kirim laporan'}
			</button>
			<SmsReportButton report={sms} />
			<a class="btn btn-secondary btn-block" href="/lapor/saya">Laporan saya</a>
		</form>
	{/if}

	<AttributionFooter updatedAt={warga.status?.updatedAt ?? null} />
</div>

<style>
	fieldset {
		margin: 0;
		min-width: 0;
	}
	.group {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.title {
		font-size: 1.0625rem;
		font-weight: 800;
	}
	.kinds {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
		margin-top: 10px;
	}
	.kind {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: var(--button-h);
		padding: 8px 10px;
		border: 1px solid var(--border);
		border-radius: var(--radius-inner);
		text-align: center;
		font-weight: 600;
		cursor: pointer;
	}
	.kind input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}
	.kind:has(input:checked) {
		border: 3px solid var(--text);
		font-weight: 800;
	}
	.kind:has(input:focus-visible) {
		outline: 3px solid var(--map-user);
		outline-offset: 2px;
	}
	select,
	textarea {
		width: 100%;
	}
	.error {
		border: 2px solid var(--text);
		font-weight: 700;
	}
</style>
