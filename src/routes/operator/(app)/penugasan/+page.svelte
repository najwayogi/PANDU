<script lang="ts">
	import { page } from '$app/state';
	import { createAssignment } from '#lib/api/client.ts';
	import { ApiError, type ReceiptState } from '#lib/api/types.ts';
	import Pager from '#lib/components/Pager.svelte';
	import { typeLabels } from '#lib/components/point-meta.ts';
	import { krbLabels } from '#lib/data/peta-contoh.ts';
	import { dasbor } from '#lib/stores/dasbor.svelte.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { formatDateTime } from '#lib/utils/time.ts';

	const PER_PAGE = 10;
	const receiptLabels: Record<ReceiptState, string> = {
		terkirim: 'Terkirim',
		terbaca: 'Terbaca',
		diterima: 'Diterima'
	};

	let officerSearch = $state('');
	let placeSearch = $state('');
	let officers = $state<string[]>([]);
	let places = $state<string[]>([]);
	let placePage = $state(0);
	let historyPage = $state(0);
	let message = $state('');
	let error = $state('');
	let busy = $state(false);

	// Daftar petugas sedikit; cukup dibatasi lewat pencarian.
	const activeOfficers = $derived(
		dasbor.accounts
			.filter(
				(item) =>
					item.state === 'aktif' &&
					item.name.toLowerCase().includes(officerSearch.trim().toLowerCase())
			)
			.slice(0, 20)
	);
	// Zona paling berbahaya lebih dulu.
	const locations = $derived(
		titik.points
			.filter(
				(point) =>
					point.status === 'aktif' &&
					point.type !== 'hambatan' &&
					point.name.toLowerCase().includes(placeSearch.trim().toLowerCase())
			)
			.sort((a, b) => (b.zonaKRB ?? 0) - (a.zonaKRB ?? 0) || a.name.localeCompare(b.name))
	);
	const placePages = $derived(Math.max(1, Math.ceil(locations.length / PER_PAGE)));
	const currentPlacePage = $derived(Math.min(placePage, placePages - 1));
	const placeRows = $derived(
		locations.slice(currentPlacePage * PER_PAGE, (currentPlacePage + 1) * PER_PAGE)
	);
	const history = $derived([...dasbor.assignments].sort((a, b) => b.sentAt.localeCompare(a.sentAt)));
	const historyPages = $derived(Math.max(1, Math.ceil(history.length / PER_PAGE)));
	const currentHistory = $derived(Math.min(historyPage, historyPages - 1));
	const historyRows = $derived(
		history.slice(currentHistory * PER_PAGE, (currentHistory + 1) * PER_PAGE)
	);

	const placeName = (id: string) => titik.points.find((point) => point.id === id)?.name ?? id;

	// Tautan "Tugaskan" dari "Perlu tindakan" memilih lokasinya.
	let linked = '';
	$effect(() => {
		const id = page.url.searchParams.get('lokasi');
		if (!id || id === linked) return;
		linked = id;
		places = [id];
	});

	async function send(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		message = '';
		error = '';
		if (!officers.length || !places.length) {
			error = 'Pilih minimal satu petugas dan satu lokasi.';
			return;
		}
		busy = true;
		let sent = 0;
		try {
			// Satu penugasan per petugas; yang sudah terkirim dikeluarkan dari pilihan.
			for (const userId of [...officers]) {
				await createAssignment(userId, [...places]);
				officers = officers.filter((id) => id !== userId);
				sent++;
			}
			message = `Penugasan terkirim ke ${sent} petugas.`;
			places = [];
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Gagal mengirim penugasan.';
			if (sent) error += ` ${sent} petugas sudah menerima kiriman.`;
		} finally {
			await dasbor.refresh();
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>Penugasan — PANDU Operator</title>
</svelte:head>

<div class="stack">
	<h2>Penugasan</h2>

	<form class="card stack" onsubmit={send}>
		<h3>Penugasan baru</h3>
		<fieldset>
			<legend>Petugas aktif ({officers.length} dipilih)</legend>
			<label class="field">
				Cari petugas
				<input type="search" bind:value={officerSearch} maxlength="60" />
			</label>
			{#each activeOfficers as account (account.userId)}
				<label class="check">
					<input type="checkbox" value={account.userId} bind:group={officers} />
					{account.name}{account.area ? ` — ${account.area}` : ''}
					{account.online ? '(online)' : ''}
				</label>
			{:else}
				<p class="muted">Tidak ada petugas aktif yang cocok.</p>
			{/each}
		</fieldset>
		<fieldset>
			<legend>Lokasi ({places.length} dipilih)</legend>
			<label class="field">
				Cari lokasi
				<input type="search" bind:value={placeSearch} maxlength="60" />
			</label>
			{#each placeRows as point (point.id)}
				<label class="check">
					<input type="checkbox" value={point.id} bind:group={places} />
					{point.name} · {typeLabels[point.type]}{point.zonaKRB
						? ` · ${krbLabels[point.zonaKRB]}`
						: ''}
				</label>
			{:else}
				<p class="muted">Tidak ada lokasi yang cocok.</p>
			{/each}
			<Pager bind:page={placePage} pages={placePages} />
		</fieldset>
		{#if error}<p role="alert"><strong>{error}</strong></p>{/if}
		{#if message}<p role="status">{message}</p>{/if}
		<button type="submit" class="btn" disabled={busy}>Kirim penugasan</button>
	</form>

	<section class="card" aria-labelledby="p-history">
		<h3 id="p-history">Terkirim</h3>
		<ul class="rows">
			{#each historyRows as item (item.id)}
				<li class="row">
					<span class="grow">
						<strong>{dasbor.name(item.userId)}</strong><br />
						{item.locationIds.map(placeName).join(', ')}<br />
						<span class="muted">{formatDateTime(item.sentAt)}</span>
					</span>
					<span class="chip">{receiptLabels[item.state]}</span>
				</li>
			{:else}
				<li class="muted">Belum ada penugasan.</li>
			{/each}
		</ul>
		<Pager bind:page={historyPage} pages={historyPages} />
	</section>
</div>

<style>
	fieldset {
		border: 1px solid var(--line, currentColor);
		border-radius: 12px;
		margin: 0;
		min-width: 0;
	}
	legend {
		font-weight: 700;
	}
</style>
