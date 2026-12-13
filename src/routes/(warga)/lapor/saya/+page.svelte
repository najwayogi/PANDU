<script lang="ts">
	import type { ReportState } from '#lib/api/types.ts';
	import AttributionFooter from '#lib/components/AttributionFooter.svelte';
	import SmsReportButton from '#lib/components/SmsReportButton.svelte';
	import { laporan } from '#lib/stores/laporan.svelte.ts';
	import { network } from '#lib/stores/online.svelte.ts';
	import { warga } from '#lib/stores/warga.svelte.ts';
	import { formatDateTime } from '#lib/utils/time.ts';
	import { hambatanLabels } from '#lib/utils/titik.ts';
	import Check from '~icons/lucide/check';
	import Clock from '~icons/lucide/clock';
	import Send from '~icons/lucide/send';
	import X from '~icons/lucide/x';
	import { onMount } from 'svelte';

	const states: Record<ReportState, { label: string; icon: typeof Check }> = {
		menunggu_sinyal: { label: 'Menunggu sinyal', icon: Clock },
		terkirim: { label: 'Terkirim', icon: Send },
		diterima: { label: 'Diterima', icon: Check },
		ditolak: { label: 'Ditolak', icon: X }
	};

	let loaded = $state(false);
	let busy = $state(false);

	onMount(() => {
		void laporan.load().then(() => (loaded = true));
	});

	async function send() {
		busy = true;
		await laporan.sync();
		busy = false;
	}
</script>

<svelte:head>
	<title>Laporan saya — PANDU</title>
</svelte:head>

<div class="stack">
	<h2>Laporan saya</h2>
	<p class="muted">Disimpan di perangkat ini saja.</p>

	{#if laporan.unsent}
		<button type="button" class="btn btn-block" onclick={send} disabled={busy || !network.online}>
			{network.online ? (busy ? 'Mengirim…' : 'Kirim sekarang') : 'Menunggu sinyal'}
		</button>
	{/if}

	<ul>
		{#each laporan.items as item (item.localId)}
			{@const State = states[item.state]}
			<li class="card group">
				<div class="head">
					<h3>{hambatanLabels[item.hambatanKind]}</h3>
					<span class="chip">
						<State.icon width="16" height="16" aria-hidden="true" />
						{State.label}
					</span>
				</div>
				<p class="muted">
					Dicatat {formatDateTime(item.capturedAt)} · {item.lat.toFixed(5)}, {item.lng.toFixed(5)}
				</p>
				{#if item.note}<p class="note">{item.note}</p>{/if}
				{#if item.state === 'diterima' && item.expiresAt}
					<p class="muted">Berlaku sampai {formatDateTime(item.expiresAt)}.</p>
				{/if}
				{#if item.state === 'menunggu_sinyal'}
					<SmsReportButton report={item} />
				{/if}
			</li>
		{:else}
			<li class="muted">{loaded ? 'Belum ada laporan.' : 'Memuat…'}</li>
		{/each}
	</ul>

	<a class="btn btn-secondary btn-block" href="/lapor">Laporkan hambatan</a>
	<AttributionFooter updatedAt={warga.status?.updatedAt ?? null} />
</div>

<style>
	ul {
		display: flex;
		flex-direction: column;
		gap: 10px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.group {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.note {
		overflow-wrap: anywhere;
	}
</style>
