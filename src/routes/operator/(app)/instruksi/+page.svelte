<script lang="ts">
	import { createInstruction, listMessageTemplates } from '#lib/api/client.ts';
	import { config } from '#lib/api/config.ts';
	import { ApiError, type MessageTemplate, type ReceiptState } from '#lib/api/types.ts';
	import Pager from '#lib/components/Pager.svelte';
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { dasbor } from '#lib/stores/dasbor.svelte.ts';
	import { warga } from '#lib/stores/warga.svelte.ts';
	import { copyText } from '#lib/utils/clipboard.ts';
	import { messageFooter } from '#lib/utils/pesan.ts';
	import { formatDateTime, isStale } from '#lib/utils/time.ts';
	import { onMount } from 'svelte';

	const PER_PAGE = 10;
	const receiptLabels: Record<ReceiptState, string> = {
		terkirim: 'Terkirim',
		terbaca: 'Terbaca',
		diterima: 'Dikonfirmasi'
	};

	let to = $state<string[]>([]);
	let text = $state('');
	let error = $state('');
	let message = $state('');
	let busy = $state(false);
	let historyPage = $state(0);
	let templates = $state.raw<MessageTemplate[]>([]);
	let copied = $state('');

	onMount(async () => {
		try {
			templates = await listMessageTemplates();
		} catch {
			copied = 'Templat tidak bisa dimuat.';
		}
	});

	const officers = $derived(dasbor.accounts.filter((item) => item.state === 'aktif'));
	const history = $derived(
		[...dasbor.instructions].sort((a, b) => b.sentAt.localeCompare(a.sentAt))
	);
	const pages = $derived(Math.max(1, Math.ceil(history.length / PER_PAGE)));
	const current = $derived(Math.min(historyPage, pages - 1));
	const rows = $derived(history.slice(current * PER_PAGE, (current + 1) * PER_PAGE));

	// Status resmi selalu ikut pada pesan yang disalin.
	const footer = $derived(
		warga.status
			? messageFooter(warga.status, isStale(warga.status.updatedAt, config.staleMinutes, clock.now))
			: ''
	);

	async function send(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		message = '';
		error = '';
		if (!to.length || !text.trim()) {
			error = 'Pilih penerima dan isi instruksi.';
			return;
		}
		busy = true;
		try {
			await createInstruction([...to], text);
			message = `Instruksi terkirim ke ${to.length} petugas.`;
			to = [];
			text = '';
			await dasbor.refresh();
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Gagal mengirim instruksi.';
		} finally {
			busy = false;
		}
	}

	async function copy(template: MessageTemplate) {
		copied = (await copyText(`${template.body}\n\n${footer}`))
			? `Templat "${template.title}" tersalin.`
			: 'Gagal menyalin. Pilih teksnya lalu salin manual.';
	}
</script>

<svelte:head>
	<title>Instruksi — PANDU Operator</title>
</svelte:head>

<div class="stack">
	<h2>Instruksi</h2>

	<form class="card stack" onsubmit={send}>
		<h3>Instruksi ke petugas</h3>
		<fieldset>
			<legend>Penerima ({to.length} dipilih)</legend>
			<button
				type="button"
				class="btn btn-secondary"
				onclick={() => (to = officers.map((item) => item.userId))}
			>
				Pilih semua petugas aktif
			</button>
			{#each officers as account (account.userId)}
				<label class="check">
					<input type="checkbox" value={account.userId} bind:group={to} />
					{account.name}
				</label>
			{:else}
				<p class="muted">Belum ada petugas aktif.</p>
			{/each}
		</fieldset>
		<label class="field">
			Isi instruksi (maksimal 500 karakter)
			<textarea rows="3" maxlength="500" bind:value={text}></textarea>
		</label>
		{#if error}<p role="alert"><strong>{error}</strong></p>{/if}
		{#if message}<p role="status">{message}</p>{/if}
		<button type="submit" class="btn" disabled={busy}>Kirim instruksi</button>
	</form>

	<section class="card" aria-labelledby="i-wa">
		<h3 id="i-wa">Templat WhatsApp</h3>
		<p class="muted">
			Salin lalu kirim sendiri. Aplikasi ini tidak mengirim pesan massal ke warga. Ganti isian dalam
			[kurung siku] sebelum dikirim.
		</p>
		{#if copied}<p role="status">{copied}</p>{/if}
		<ul class="rows">
			{#each templates as template (template.id)}
				<li class="card-inner">
					<strong>{template.title}</strong>
					<p class="preview">{template.body}{footer ? `\n\n${footer}` : ''}</p>
					<button
						type="button"
						class="btn btn-secondary"
						disabled={!footer}
						onclick={() => copy(template)}
					>
						Salin
					</button>
				</li>
			{/each}
		</ul>
	</section>

	<section class="card" aria-labelledby="i-history">
		<h3 id="i-history">Terkirim</h3>
		<ul class="rows">
			{#each rows as item (item.id)}
				<li class="row">
					<span class="grow">
						{item.text}<br />
						<span class="muted">
							{item.toUserIds.map((id) => dasbor.name(id)).join(', ')} · {formatDateTime(
								item.sentAt
							)}
						</span>
					</span>
					<span class="chip">{receiptLabels[item.state]}</span>
				</li>
			{:else}
				<li class="muted">Belum ada instruksi.</li>
			{/each}
		</ul>
		<Pager bind:page={historyPage} {pages} />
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
	.preview {
		white-space: pre-line;
		overflow-wrap: anywhere;
	}
</style>
