<script lang="ts">
	import { onMount } from 'svelte';
	import { config } from '#lib/api/config.ts';
	import { ApiError, type HambatanKind, type LatLng, type MapPoint, type NewPoint, type PointType } from '#lib/api/types.ts';
	import { typeLabels } from '#lib/components/point-meta.ts';
	import { krbLabels, rings } from '#lib/data/peta-contoh.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { zoneAt } from '#lib/utils/poligon.ts';
	import { findDuplicates, hambatanLabels, NOTE_MAX, pointTypes, validatePoint } from '#lib/utils/titik.ts';
	import TriangleAlert from '~icons/lucide/triangle-alert';

	interface Props {
		at: LatLng;
		/** Titik yang sudah ada, untuk peringatan duplikat. */
		existing: MapPoint[];
		onclose: (message?: string) => void;
		/** Kembali ke mode pilih lokasi di peta. */
		onrelocate: () => void;
	}

	let { at, existing, onclose, onrelocate }: Props = $props();

	let type = $state<PointType>('posko');
	let name = $state('');
	let capacity = $state<number | null>(null);
	let occupancy = $state<number | null>(null);
	let estimatedTotal = $state<number | null>(null);
	let hambatanKind = $state<HambatanKind>('jalan_putus');
	let radiusM = $state<number | null>(100);
	let note = $state('');
	let error = $state('');
	let confirmZone = $state(false);
	let saving = $state(false);
	let form: HTMLFormElement;

	const zone = $derived(zoneAt(at, rings));
	const unsafe = $derived(type === 'posko' && !!zone && zone >= 2);
	const duplicates = $derived(
		findDuplicates(existing, { lat: at.lat, lng: at.lng, type }, config.duplicateRadiusM)
	);

	// Konfirmasi keselamatan berlaku untuk lokasi dan jenis tertentu saja.
	$effect(() => {
		void at;
		void type;
		confirmZone = false;
		error = '';
	});

	onMount(() => {
		form.scrollIntoView({ block: 'nearest' });
		form.querySelector('select')?.focus({ preventScroll: true });
	});

	function build(): NewPoint {
		const point: NewPoint = {
			id: crypto.randomUUID(),
			type,
			name: name.trim() || (type === 'hambatan' ? hambatanLabels[hambatanKind] : ''),
			lat: at.lat,
			lng: at.lng,
			note: note.trim() || undefined,
			capturedAt: new Date().toISOString()
		};
		if (type === 'posko') {
			point.capacity = capacity ?? undefined;
			point.occupancy = occupancy ?? undefined;
		} else if (type === 'hambatan') {
			point.hambatanKind = hambatanKind;
			point.radiusM = radiusM ?? undefined;
		} else {
			point.estimatedTotal = estimatedTotal ?? undefined;
		}
		return point;
	}

	async function save(confirmed: boolean) {
		if (saving) return;
		const point = build();
		error = validatePoint(point, config.areaBbox);
		if (error) return;
		if (unsafe && !confirmed) {
			confirmZone = true;
			return;
		}
		saving = true;
		try {
			await titik.add(point);
			onclose(
				titik.role === 'operator'
					? 'Titik disimpan dan aktif.'
					: 'Titik masuk antrean. Tampil ke warga setelah diverifikasi operator.'
			);
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Gagal menyimpan titik.';
		} finally {
			saving = false;
		}
	}
</script>

<form
	class="card"
	bind:this={form}
	novalidate
	aria-labelledby="add-title"
	onsubmit={(event) => {
		event.preventDefault();
		void save(false);
	}}
>
	<h3 id="add-title">Tambah titik</h3>
	<p class="muted">
		{at.lat.toFixed(5)}, {at.lng.toFixed(5)}. Penanda di peta bisa digeser.
	</p>
	<button type="button" class="btn btn-secondary" onclick={onrelocate}>Ubah lokasi</button>

	<label for="point-type">Jenis titik</label>
	<select id="point-type" bind:value={type}>
		{#each pointTypes as value (value)}
			<option {value}>{typeLabels[value]}</option>
		{/each}
	</select>

	{#if type === 'hambatan'}
		<label for="point-kind">Jenis hambatan</label>
		<select id="point-kind" bind:value={hambatanKind}>
			{#each Object.entries(hambatanLabels) as [value, label] (value)}
				<option {value}>{label}</option>
			{/each}
		</select>
		<label for="point-radius">Radius (meter)</label>
		<input id="point-radius" type="number" inputmode="numeric" min="5" max="5000" bind:value={radiusM} />
	{/if}

	<label for="point-name">Nama{type === 'hambatan' ? ' (boleh kosong)' : ''}</label>
	<input id="point-name" bind:value={name} maxlength="60" autocomplete="off" />

	{#if type === 'posko'}
		<label for="point-capacity">Kapasitas (orang)</label>
		<input id="point-capacity" type="number" inputmode="numeric" min="0" bind:value={capacity} />
		<label for="point-occupancy">Sudah terisi (orang)</label>
		<input id="point-occupancy" type="number" inputmode="numeric" min="0" bind:value={occupancy} />
	{:else if type !== 'hambatan'}
		<label for="point-total">Perkiraan total penghuni (boleh kosong)</label>
		<input id="point-total" type="number" inputmode="numeric" min="0" bind:value={estimatedTotal} />
	{/if}

	<label for="point-note">Catatan (boleh kosong)</label>
	<textarea id="point-note" rows="2" maxlength={NOTE_MAX} bind:value={note}></textarea>

	{#if duplicates.length}
		<p class="warn" role="status">
			<TriangleAlert width="20" height="20" aria-hidden="true" />
			<span>
				<strong>Mungkin sudah ada:</strong>
				{duplicates.map((point) => point.name).join(', ')} berada dalam {config.duplicateRadiusM} m.
			</span>
		</p>
	{/if}

	{#if error}<p class="warn" role="alert"><strong>{error}</strong></p>{/if}

	{#if confirmZone && zone}
		<div class="warn" role="alertdialog" aria-labelledby="zone-title" aria-describedby="zone-text">
			<TriangleAlert width="20" height="20" aria-hidden="true" />
			<div>
				<p id="zone-title"><strong>Lokasi ini berada di zona bahaya resmi. Yakin?</strong></p>
				<p id="zone-text" class="muted">
					Terdeteksi di {krbLabels[zone]} pada peta zona ilustrasi. Periksa peta KRB resmi.
				</p>
				<div class="row">
					<button type="button" class="btn" disabled={saving} onclick={() => save(true)}>
						Ya, tetap simpan
					</button>
					<button type="button" class="btn btn-secondary" onclick={() => (confirmZone = false)}>
						Tidak
					</button>
				</div>
			</div>
		</div>
	{:else}
		<div class="row">
			<button type="submit" class="btn" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan'}</button>
			<button type="button" class="btn btn-secondary" onclick={() => onclose()}>Batal</button>
		</div>
	{/if}
</form>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	label {
		font-weight: 700;
	}
	input,
	select,
	textarea {
		width: 100%;
	}
	.warn {
		display: flex;
		gap: 10px;
		padding: 10px 12px;
		border: 2px solid var(--text);
		border-radius: var(--radius-inner);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 8px;
	}
</style>
