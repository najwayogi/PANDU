<script lang="ts">
	import Accordion from '#lib/components/Accordion.svelte';
	import AttributionFooter from '#lib/components/AttributionFooter.svelte';
	import Checklist from '#lib/components/Checklist.svelte';
	import { kontakDarurat } from '#lib/data/kontak.ts';
	import {
		jenisBahaya,
		panduanSaatLetusan,
		panduanSetelahLetusan,
		sumberPanduan,
		tasSiaga
	} from '#lib/data/panduan.ts';
	import { simulation } from '#lib/stores/simulasi.svelte.ts';
	import { location } from '#lib/stores/location.svelte.ts';
	import { warga } from '#lib/stores/warga.svelte.ts';
	import { copyText } from '#lib/utils/clipboard.ts';
	import { readStorage, writeStorage } from '#lib/utils/storage.ts';
	import Construction from '~icons/lucide/construction';
	import Copy from '~icons/lucide/copy';
	import MessageCircle from '~icons/lucide/message-circle';
	import PhoneCall from '~icons/lucide/phone-call';
	import Siren from '~icons/lucide/siren';
	import TriangleAlert from '~icons/lucide/triangle-alert';
	import Wind from '~icons/lucide/wind';

	const isStrings = (v: unknown): v is string[] =>
		Array.isArray(v) && v.every((item) => typeof item === 'string');

	let checked = $state(readStorage('pandu.tas', [], isStrings));
	let copied = $state('');

	/* Teks dibuat di perangkat; baru terkirim bila pengguna sendiri mengirimnya. */
	const message = $derived.by(() => {
		if (location.mode === 'manual' && location.desa) {
			return `Saya butuh bantuan. Saya di sekitar ${location.desa.name}, Kecamatan ${location.desa.district} (desa dipilih manual, bukan posisi GPS).`;
		}
		if (!location.gps) return '';
		const lat = location.gps.lat.toFixed(5);
		const lng = location.gps.lng.toFixed(5);
		const mark = simulation.active ? '[SIMULASI, bukan kejadian nyata] ' : '';
		return `${mark}Saya butuh bantuan. Lokasi GPS saya: ${lat}, ${lng} (akurasi ±${Math.round(location.gps.accuracy)} m). https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;
	});

	async function copy() {
		copied = (await copyText(message)) ? 'Teks disalin.' : 'Gagal menyalin. Salin secara manual.';
	}
</script>

<svelte:head>
	<title>Bantuan — PANDU</title>
</svelte:head>

<div class="stack">
	<h2>Bantuan</h2>

	<section class="card group" aria-labelledby="call-title">
		<h3 id="call-title">Telepon cepat</h3>
		{#each kontakDarurat as kontak (kontak.label)}
			{#if kontak.number}
				<a class="btn btn-block" href="tel:{kontak.number}">
					<PhoneCall width="20" height="20" aria-hidden="true" />
					Telepon {kontak.label}
				</a>
			{:else}
				<button type="button" class="btn btn-secondary btn-block" disabled>
					<PhoneCall width="20" height="20" aria-hidden="true" />
					{kontak.label}: [nomor belum diisi]
				</button>
			{/if}
		{/each}
	</section>

	<section class="card group" aria-labelledby="report-title">
		<h3 id="report-title">Jalan atau jembatan terhambat?</h3>
		<a class="btn btn-block" href="/lapor">
			<Construction width="20" height="20" aria-hidden="true" />
			Laporkan hambatan
		</a>
		<a class="btn btn-secondary btn-block" href="/lapor/saya">Laporan saya</a>
	</section>

	<section class="card group" aria-labelledby="send-title">
		<h3 id="send-title">Kirim lokasi saya</h3>
		{#if message}
			<p class="card-inner message">{message}</p>
			<a
				class="btn btn-block"
				href="https://wa.me/?text={encodeURIComponent(message)}"
				target="_blank"
				rel="noopener noreferrer"
			>
				<MessageCircle width="20" height="20" aria-hidden="true" />
				Kirim lewat WhatsApp
			</a>
			<a class="btn btn-secondary btn-block" href="sms:?&body={encodeURIComponent(message)}">
				Kirim lewat SMS
			</a>
			<button type="button" class="btn btn-secondary btn-block" onclick={copy}>
				<Copy width="20" height="20" aria-hidden="true" />
				Salin teks
			</button>
			<p class="muted" role="status">{copied}</p>
		{:else}
			<p class="muted">Lokasi belum diketahui.</p>
			<button type="button" class="btn btn-block" onclick={() => location.useGps()}>
				Aktifkan lokasi
			</button>
			<button
				type="button"
				class="btn btn-secondary btn-block"
				onclick={() => (location.pickerOpen = true)}
			>
				Pilih desa manual
			</button>
		{/if}
	</section>

	<h3>Panduan</h3>
	<Accordion title="Saat letusan" icon={Siren}>
		<ul>
			{#each panduanSaatLetusan as item (item)}<li>{item}</li>{/each}
		</ul>
	</Accordion>
	<Accordion title="Setelah letusan" icon={Wind}>
		<ul>
			{#each panduanSetelahLetusan as item (item)}<li>{item}</li>{/each}
		</ul>
	</Accordion>
	<Accordion title="Jenis bahaya" icon={TriangleAlert}>
		<dl>
			{#each jenisBahaya as bahaya (bahaya.nama)}
				<dt>{bahaya.nama}</dt>
				<dd>{bahaya.uraian}</dd>
			{/each}
		</dl>
	</Accordion>
	<p class="muted">{sumberPanduan}</p>

	<Checklist
		title="Tas siaga (opsional)"
		items={tasSiaga}
		bind:checked
		onchange={() => writeStorage('pandu.tas', checked)}
	/>

	<AttributionFooter updatedAt={warga.status?.updatedAt ?? null} />
</div>

<style>
	.group {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.message {
		overflow-wrap: anywhere;
		font-size: 0.875rem;
	}
	ul {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin: 0;
		padding-left: 20px;
	}
	dl {
		margin: 0;
	}
	dt {
		font-weight: 800;
	}
	dd {
		margin: 0 0 10px;
	}
</style>
