<script lang="ts">
	import { addEvacuationEvent } from '#lib/api/client.ts';
	import { ApiError } from '#lib/api/types.ts';
	import Pager from '#lib/components/Pager.svelte';
	import ProgressRing from '#lib/components/ProgressRing.svelte';
	import { krbLabels } from '#lib/data/peta-contoh.ts';
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { dasbor } from '#lib/stores/dasbor.svelte.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import {
		laggingOfficers,
		locationStateLabels,
		zoneProgress,
		type LocationProgress
	} from '#lib/utils/dasbor.ts';
	import { progress } from '#lib/utils/evakuasi.ts';
	import { NOTE_MAX } from '#lib/utils/titik.ts';

	const PER_PAGE = 20;

	let search = $state('');
	let pageNumber = $state(0);
	let openId = $state('');
	let amount = $state<number | null>(null);
	let note = $state('');
	let error = $state('');
	let message = $state('');
	let busy = $state(false);

	const zones = $derived(zoneProgress(dasbor.fieldData(titik.points)));
	const places = $derived(
		zones
			.flatMap((zone) => zone.locations)
			.filter((item) => item.point.name.toLowerCase().includes(search.trim().toLowerCase()))
	);
	const pages = $derived(Math.max(1, Math.ceil(places.length / PER_PAGE)));
	const current = $derived(Math.min(pageNumber, pages - 1));
	const rows = $derived(places.slice(current * PER_PAGE, (current + 1) * PER_PAGE));

	// Lokasi yang dipegang petugas tertinggal: angkanya mungkin belum lengkap, bukan nol.
	const incomplete = $derived.by(() => {
		const late = new Set(laggingOfficers(dasbor.accounts, clock.now).map((item) => item.userId));
		return new Set(
			dasbor.assignments.filter((item) => late.has(item.userId)).flatMap((item) => item.locationIds)
		);
	});

	const zoneName = (zone?: 1 | 2 | 3) => (zone ? krbLabels[zone] : 'Di luar zona');

	function toggle(id: string) {
		openId = openId === id ? '' : id;
		amount = null;
		note = '';
		error = '';
	}

	async function correct(event: SubmitEvent, item: LocationProgress) {
		event.preventDefault();
		if (busy) return;
		if (!amount || !Number.isInteger(amount) || amount < 1 || amount > item.total) {
			error = `Isi angka bulat 1 sampai ${item.total}.`;
			return;
		}
		if (!note.trim()) {
			error = 'Alasan koreksi wajib diisi.';
			return;
		}
		busy = true;
		error = '';
		try {
			await addEvacuationEvent({
				id: crypto.randomUUID(),
				locationId: item.point.id,
				delta: -amount,
				capturedAt: new Date().toISOString(),
				note: `Koreksi: ${note.trim()}`.slice(0, NOTE_MAX)
			});
			message = `Koreksi −${amount} untuk ${item.point.name} dicatat.`;
			openId = '';
			await dasbor.refresh();
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Gagal menyimpan koreksi.';
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>Progres evakuasi — PANDU Operator</title>
</svelte:head>

<div class="stack">
	<h2>Progres evakuasi</h2>
	<p class="muted">Data lapangan dari catatan petugas, bukan data resmi. Zona bersifat ilustrasi.</p>
	{#if message}<p class="card-inner" role="status">{message}</p>{/if}

	{#if !dasbor.loaded}
		<p class="card-inner" role="status">Memuat data…</p>
	{:else}
		<ul class="zones" aria-label="Ringkasan per zona">
			{#each zones as zone (zone.zone ?? 0)}
				{@const ratio = progress(zone.total, zone.estimated ?? undefined)}
				<li class="card row">
					{#if ratio !== null}
						<ProgressRing value={ratio} label="Progres {zoneName(zone.zone)}" />
					{/if}
					<span class="grow">
						<strong>{zoneName(zone.zone)}</strong><br />
						{zone.total} dievakuasi{zone.estimated !== null
									? ` dari perkiraan ${zone.estimated}`
									: ''}<br />
						<span class="muted">{zone.locations.length} lokasi</span>
					</span>
				</li>
			{:else}
				<li class="card-inner">Belum ada desa atau area kritis aktif.</li>
			{/each}
		</ul>

		<section class="card" aria-labelledby="e-places">
			<h3 id="e-places">Per lokasi (urut prioritas zona)</h3>
			<label class="field">
				Cari lokasi
				<input type="search" bind:value={search} maxlength="60" />
			</label>
			<ul class="rows">
				{#each rows as item (item.point.id)}
					<li class="card-inner">
						<div class="row">
							{#if item.ratio !== null}
								<ProgressRing value={item.ratio} label="Progres {item.point.name}" size={56} />
							{/if}
							<span class="grow">
								<strong>{item.point.name}</strong>
								<span class="chip">{zoneName(item.point.zonaKRB)}</span><br />
								{item.total} dievakuasi{item.point.estimatedTotal
									? ` dari perkiraan ${item.point.estimatedTotal}`
									: ''}
								· {locationStateLabels[item.status]}
								{#if incomplete.has(item.point.id)}
									<br /><strong>Angka mungkin belum lengkap (petugas belum sinkron).</strong>
								{/if}
							</span>
							<button
								type="button"
								class="btn btn-secondary"
								aria-expanded={openId === item.point.id}
								onclick={() => toggle(item.point.id)}
							>
								Rincian
							</button>
						</div>
						{#if openId === item.point.id}
							<div class="stack detail">
								{#if item.contributions.length}
									<table class="table">
										<caption class="sr-only">Kontribusi per petugas</caption>
										<thead><tr><th scope="col">Pencatat</th><th scope="col">Jumlah</th></tr></thead>
										<tbody>
											{#each item.contributions as part (part.userId)}
												<tr><td>{dasbor.name(part.userId)}</td><td>{part.total}</td></tr>
											{/each}
										</tbody>
									</table>
								{:else}
									<p class="muted">Belum ada catatan evakuasi.</p>
								{/if}
								{#if item.total > 0}
									<form class="stack" novalidate onsubmit={(event) => correct(event, item)}>
										<label class="field">
											Kurangi (hitungan ganda)
											<input type="number" inputmode="numeric" min="1" bind:value={amount} />
										</label>
										<label class="field">
											Alasan koreksi
											<input maxlength={NOTE_MAX - 10} bind:value={note} />
										</label>
										{#if error}<p role="alert"><strong>{error}</strong></p>{/if}
										<button type="submit" class="btn" disabled={busy}>Simpan koreksi</button>
									</form>
								{/if}
							</div>
						{/if}
					</li>
				{:else}
					<li class="muted">Tidak ada lokasi yang cocok.</li>
				{/each}
			</ul>
			<Pager bind:page={pageNumber} {pages} />
		</section>
	{/if}
</div>

<style>
	.zones {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: var(--gap);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.detail {
		margin-top: 10px;
	}
</style>
