<script lang="ts">
	import { createPoint } from '#lib/api/client.ts';
	import { config } from '#lib/api/config.ts';
	import { ApiError } from '#lib/api/types.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { parseSmsReport } from '#lib/utils/sms.ts';
	import { formatDateTime } from '#lib/utils/time.ts';
	import { hambatanLabels, inBbox } from '#lib/utils/titik.ts';

	let text = $state('');
	let message = $state('');
	let error = $state('');
	let busy = $state(false);

	const parsed = $derived(text.trim() ? parseSmsReport(text) : null);
	const outside = $derived(
		parsed?.value.lat !== undefined &&
			!inBbox({ lat: parsed.value.lat, lng: parsed.value.lng! }, config.areaBbox)
	);

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (busy || !parsed?.ok || outside) return;
		const { lat, lng, hambatanKind, capturedAt, note } = parsed.value;
		busy = true;
		error = '';
		try {
			await createPoint({
				id: crypto.randomUUID(),
				type: 'hambatan',
				name: hambatanLabels[hambatanKind!],
				hambatanKind,
				radiusM: 50,
				lat: lat!,
				lng: lng!,
				note,
				capturedAt: capturedAt!,
				source: 'sms'
			});
			text = '';
			message = 'Disimpan ke antrean verifikasi.';
			await titik.sync();
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Gagal menyimpan.';
		} finally {
			busy = false;
		}
	}
</script>

<details class="card">
	<summary>Masukkan laporan dari SMS</summary>
	<form class="stack" onsubmit={save}>
		<label class="field">
			Tempel isi SMS
			<textarea
				rows="3"
				maxlength="320"
				bind:value={text}
				oninput={() => (message = '')}
				placeholder="PANDU HAMBATAN | JALAN-PUTUS | [lintang],[bujur] | [tanggal/bulan jam:menit] | [catatan]"
			></textarea>
		</label>

		{#if parsed}
			{@const value = parsed.value}
			<dl class="card-inner" aria-label="Pratinjau">
				<dt>Jenis</dt>
				<dd>{value.hambatanKind ? hambatanLabels[value.hambatanKind] : parsed.errors.kind}</dd>
				<dt>Koordinat</dt>
				<dd>
					{value.lat === undefined ? parsed.errors.location : `${value.lat}, ${value.lng}`}
					{#if outside}<strong>Di luar area Semeru.</strong>{/if}
				</dd>
				<dt>Waktu</dt>
				<dd>{value.capturedAt ? formatDateTime(value.capturedAt) : parsed.errors.time}</dd>
				<dt>Catatan</dt>
				<dd>{parsed.errors.note ?? value.note ?? '—'}</dd>
				{#if parsed.errors.header}
					<dt>Awalan</dt>
					<dd>{parsed.errors.header}</dd>
				{/if}
			</dl>
		{/if}

		{#if error}<p role="alert"><strong>{error}</strong></p>{/if}
		{#if message}<p role="status">{message}</p>{/if}
		<button type="submit" class="btn" disabled={busy || !parsed?.ok || outside}>
			Simpan sebagai laporan SMS
		</button>
	</form>
</details>

<style>
	summary {
		min-height: var(--tap);
		display: flex;
		align-items: center;
		font-weight: 800;
		cursor: pointer;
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
</style>
