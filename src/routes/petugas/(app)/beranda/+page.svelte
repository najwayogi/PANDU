<script lang="ts">
	import { untrack } from 'svelte';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { tugas } from '#lib/stores/tugas.svelte.ts';
	import { describeAction } from '#lib/utils/antrean.ts';
	import { formatDateTime } from '#lib/utils/time.ts';

	let error = $state('');

	const fresh = $derived(tugas.assignments.filter((item) => item.state !== 'diterima').length);

	// Instruksi yang tampil di layar dianggap sudah dibaca.
	$effect(() => {
		if (tugas.instructions.some((item) => item.state === 'terkirim')) {
			untrack(() => void tugas.markRead('instruksi'));
		}
	});

	async function confirm(id: string) {
		error = '';
		try {
			await tugas.accept('instruksi', id);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Gagal menyimpan.';
		}
	}
</script>

<svelte:head>
	<title>Beranda petugas — PANDU</title>
</svelte:head>

<div class="stack">
	<h2>Beranda</h2>

	<section class="card" aria-labelledby="b-sync">
		<h3 id="b-sync">Sinkronisasi</h3>
		<p>
			{titik.pending ? `${titik.pending} catatan belum terkirim.` : 'Tidak ada antrean kirim.'}<br />
			<span class="muted">
				{tugas.lastSyncAt
					? `Terakhir sinkron ${formatDateTime(tugas.lastSyncAt)}`
					: 'Belum pernah sinkron di perangkat ini.'}
			</span>
		</p>
		{#if titik.result}<p role="status">Hasil kirim: {titik.result}.</p>{/if}
		{#if tugas.error}<p role="alert">{tugas.error} Menampilkan data tersimpan.</p>{/if}
		{#if titik.failed.length}
			<ul class="rows" aria-label="Gagal dikirim">
				{#each titik.failed as item (item.id)}
					<li class="card-inner row">
						<span class="grow">
							<strong>Gagal:</strong>
							{describeAction(item.action)}. {item.error?.message}
						</span>
						<button type="button" class="btn btn-secondary" onclick={() => titik.discard(item.id)}>
							Buang
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="card" aria-labelledby="b-tasks">
		<h3 id="b-tasks">Tugas</h3>
		<p>
			{tugas.locationIds.size} lokasi ditugaskan.
			{#if fresh}<strong>{fresh} penugasan baru belum diterima.</strong>{/if}
		</p>
		<a class="btn btn-block" href="/petugas/tugas">Buka daftar tugas</a>
	</section>

	<section class="card" aria-labelledby="b-inbox">
		<h3 id="b-inbox">Instruksi dari operator</h3>
		{#if error}<p role="alert"><strong>{error}</strong></p>{/if}
		<ul class="rows">
			{#each tugas.instructions as item (item.id)}
				<li class="card-inner">
					<p>{item.text}</p>
					<p class="muted">Dikirim {formatDateTime(item.sentAt)}</p>
					{#if item.state === 'diterima'}
						<span class="chip">Sudah dikonfirmasi</span>
					{:else}
						<button type="button" class="btn btn-block" onclick={() => confirm(item.id)}>
							Dikonfirmasi
						</button>
					{/if}
				</li>
			{:else}
				<li class="muted">{tugas.loaded ? 'Belum ada instruksi.' : 'Memuat…'}</li>
			{/each}
		</ul>
	</section>
</div>
