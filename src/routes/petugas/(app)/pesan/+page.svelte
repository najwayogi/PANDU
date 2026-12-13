<script lang="ts">
	import { getImpactEstimate, listShelters, type ShelterInfo } from '#lib/api/client.ts';
	import { config } from '#lib/api/config.ts';
	import type { ImpactEstimate, MessageKind } from '#lib/api/types.ts';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import { desaList } from '#lib/data/desa.ts';
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { petugas } from '#lib/stores/petugas.svelte.ts';
	import { warga } from '#lib/stores/warga.svelte.ts';
	import { copyText } from '#lib/utils/clipboard.ts';
	import { fillPlaceholders, messageFooter } from '#lib/utils/pesan.ts';
	import { isStale, remainingRange } from '#lib/utils/time.ts';
	import { onMount } from 'svelte';
	import Copy from '~icons/lucide/copy';
	import MessageCircle from '~icons/lucide/message-circle';

	let kind = $state<MessageKind>('kenaikan-status');
	let locationId = $state('');
	let shelterId = $state('');
	let areaId = $state('');
	let shelters = $state<ShelterInfo[]>(warga.shelters ?? []);
	let estimate = $state<ImpactEstimate | null>(null);
	let estimateNote = $state('');
	let feedback = $state('');

	onMount(async () => {
		try {
			shelters = await listShelters();
		} catch {
			// Daftar tersimpan tetap dipakai.
		}
	});

	const template = $derived(petugas.templates.find((item) => item.id === kind) ?? null);
	const needsLocation = $derived(kind === 'evakuasi-dimulai' || kind === 'update-progres');
	const location = $derived(petugas.locations.find((item) => item.id === locationId) ?? null);
	const shelter = $derived(shelters.find((item) => item.id === shelterId) ?? null);

	const generated = $derived.by(() => {
		if (!template) return '';
		let text = fillPlaceholders(template.body, {
			'Nama Desa': location?.name,
			'Nama Posko': shelter?.name,
			n: location ? String(petugas.count(location.id)) : undefined
		});
		if (kind === 'update-progres' && location) {
			text += ` Perkiraan total ${petugas.total(location)} jiwa (estimasi).`;
		}
		return text;
	});
	/* Bisa disunting; disusun ulang bila keadaan atau datanya berubah. */
	let body = $derived(generated);

	const unfilled = $derived(body.match(/\[(Nama Desa|Nama Posko|n)\]/g) ?? []);

	const stale = $derived(
		!!warga.status && isStale(warga.status.updatedAt, config.staleMinutes, clock.now)
	);

	const estimateLine = $derived.by(() => {
		const desa = desaList.find((item) => item.id === areaId);
		if (!desa || !estimate || isStale(estimate.computedAt, config.staleMinutes, clock.now)) {
			return '';
		}
		const range = remainingRange(
			estimate.minMinutes,
			estimate.maxMinutes,
			estimate.computedAt,
			clock.now
		);
		if (range.passed) return '';
		return `Estimasi aplikasi untuk ${desa.name} (estimasi, bukan prakiraan resmi): aliran lava/lahar ± ${range.min}–${range.max} menit. Tidak mencakup awan panas, gas, dan abu.`;
	});

	const message = $derived(
		warga.status
			? [body.trim(), estimateLine, messageFooter(warga.status, stale)].filter(Boolean).join('\n\n')
			: ''
	);

	async function selectArea(id: string) {
		areaId = id;
		estimate = null;
		estimateNote = '';
		if (!id) return;
		estimateNote = 'Memuat estimasi…';
		try {
			const value = await getImpactEstimate(id);
			if (areaId !== id) return;
			estimate = value;
			estimateNote = !value
				? 'Tidak ada kejadian aktif, jadi estimasi tidak disertakan.'
				: isStale(value.computedAt, config.staleMinutes)
					? 'Data estimasi kedaluwarsa, jadi tidak disertakan.'
					: '';
		} catch {
			if (areaId === id) estimateNote = 'Estimasi tidak bisa dimuat.';
		}
	}

	async function copy() {
		feedback = (await copyText(message))
			? 'Pesan tersalin.'
			: 'Gagal menyalin. Pilih teks di pratinjau lengkap lalu salin manual.';
	}
</script>

<svelte:head>
	<title>Kirim Pesan — PANDU</title>
</svelte:head>

<div class="stack">
	<h2>Pesan WhatsApp</h2>

	{#if !petugas.templates.length}
		<StateMessage
			kind={petugas.loading ? 'loading' : 'empty'}
			title={petugas.loading ? 'Memuat templat…' : 'Templat belum tersedia'}
		/>
	{:else}
		<div class="layout">
			<div class="card form">
				<label for="kind">Keadaan</label>
				<select id="kind" bind:value={kind} onchange={() => (feedback = '')}>
					{#each petugas.templates as item (item.id)}
						<option value={item.id}>{item.title}</option>
					{/each}
				</select>

				{#if needsLocation}
					<label for="location">Desa</label>
					<select id="location" bind:value={locationId}>
						<option value="">Pilih desa</option>
						{#each petugas.ranked as item (item.id)}
							<option value={item.id}>{item.name}</option>
						{/each}
					</select>
				{/if}
				{#if kind === 'evakuasi-dimulai'}
					<label for="shelter">Pos pengungsian</label>
					<select id="shelter" bind:value={shelterId}>
						<option value="">Pilih pos</option>
						{#each shelters as item (item.id)}
							<option value={item.id}>{item.name}</option>
						{/each}
					</select>
				{/if}

				<label for="area">Sertakan estimasi (opsional)</label>
				<select
					id="area"
					value={areaId}
					onchange={(event) => selectArea(event.currentTarget.value)}
				>
					<option value="">Tanpa estimasi</option>
					{#each desaList as item (item.id)}
						<option value={item.id}>{item.name} — {item.district}</option>
					{/each}
				</select>
				{#if estimateNote}<p class="muted" role="status">{estimateNote}</p>{/if}
			</div>

			<div class="card form">
				<label for="body">Isi pesan (bisa disunting)</label>
				<textarea id="body" rows="6" maxlength="1000" bind:value={body}></textarea>
				{#if unfilled.length}
					<p class="warning" role="status">
						Masih ada bagian kosong: {unfilled.join(', ')}. Pilih datanya atau isi manual.
					</p>
				{/if}

				{#if warga.status}
					<h3>Pratinjau lengkap</h3>
					<pre class="card-inner">{message}</pre>
					<p class="muted">Status resmi, waktu, dan sumber ditambahkan otomatis.</p>
					{#if stale}
						<p class="warning">Data status kedaluwarsa. Periksa MAGMA sebelum mengirim.</p>
					{/if}
				{:else}
					<p class="warning" role="alert">
						Status resmi belum tersedia, jadi pesan belum bisa disalin.
					</p>
				{/if}

				<button type="button" class="btn btn-block" disabled={!message} onclick={copy}>
					<Copy width="20" height="20" aria-hidden="true" />
					Salin
				</button>
				{#if message}
					<a
						class="btn btn-secondary btn-block"
						href="https://wa.me/?text={encodeURIComponent(message)}"
						target="_blank"
						rel="noopener noreferrer"
					>
						<MessageCircle width="20" height="20" aria-hidden="true" />
						Buka di WhatsApp
					</a>
				{/if}
				<p role="status">{feedback}</p>
			</div>
		</div>
	{/if}
</div>

<style>
	.layout {
		display: flex;
		flex-direction: column;
		gap: var(--gap);
	}
	.form {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-width: 0;
	}
	label {
		font-weight: 700;
	}
	select,
	textarea {
		width: 100%;
	}
	textarea {
		resize: vertical;
	}
	pre {
		margin: 0;
		font: inherit;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		user-select: text;
	}
	.warning {
		padding: 10px 12px;
		border: 2px solid var(--text);
		border-radius: var(--radius-inner);
		font-weight: 600;
	}
	@media (min-width: 1024px) {
		.layout {
			display: grid;
			grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
			align-items: start;
		}
	}
</style>
