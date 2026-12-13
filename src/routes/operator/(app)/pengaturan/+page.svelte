<script lang="ts">
	import { saveSettings } from '#lib/api/client.ts';
	import { ApiError } from '#lib/api/types.ts';
	import { dasbor } from '#lib/stores/dasbor.svelte.ts';

	// Mengikuti nilai tersimpan sampai disunting.
	let staleMinutes = $derived<number | null>(dasbor.settings?.staleMinutes ?? null);
	let reportHours = $derived<number | null>(dasbor.settings?.reportHours ?? null);
	let area = $derived(dasbor.settings?.area ?? '');
	let message = $state('');
	let error = $state('');
	let busy = $state(false);

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		message = '';
		error = '';
		busy = true;
		try {
			await saveSettings({
				staleMinutes: staleMinutes ?? 0,
				reportHours: reportHours ?? 0,
				area: area.trim()
			});
			await dasbor.refresh();
			message = 'Pengaturan disimpan.';
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Gagal menyimpan.';
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>Pengaturan — PANDU Operator</title>
</svelte:head>

<div class="stack">
	<h2>Pengaturan</h2>
	{#if !dasbor.settings}
		<p class="card-inner" role="status">Memuat pengaturan…</p>
	{:else}
		<form class="card stack" novalidate onsubmit={save}>
			<label class="field">
				Data dianggap kedaluwarsa setelah (menit, 5–1440)
				<input type="number" inputmode="numeric" min="5" max="1440" bind:value={staleMinutes} />
			</label>
			<label class="field">
				Masa berlaku laporan hambatan (jam, 1–720)
				<input type="number" inputmode="numeric" min="1" max="720" bind:value={reportHours} />
			</label>
			<label class="field">
				Wilayah atau gunung aktif
				<input maxlength="60" bind:value={area} />
			</label>
			{#if error}<p role="alert"><strong>{error}</strong></p>{/if}
			{#if message}<p role="status">{message}</p>{/if}
			<button type="submit" class="btn" disabled={busy}>Simpan</button>
		</form>
	{/if}
</div>
