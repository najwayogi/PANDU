<script lang="ts">
	import { createPoint, updatePoint } from '#lib/api/client.ts';
	import { config } from '#lib/api/config.ts';
	import { ApiError, type HambatanKind, type MapPoint, type PointType } from '#lib/api/types.ts';
	import { typeLabels } from '#lib/components/point-meta.ts';
	import { krbLabels, rings } from '#lib/data/peta-contoh.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { zoneAt } from '#lib/utils/poligon.ts';
	import {
		findDuplicates,
		hambatanLabels,
		NOTE_MAX,
		pointTypes,
		validatePoint
	} from '#lib/utils/titik.ts';

	interface Props {
		/** Kosong = tambah baru. Salinan saat dibuka: versinya dipakai untuk `ifVersion`. */
		point?: MapPoint;
		onclose: (message?: string) => void;
	}

	let { point, onclose }: Props = $props();

	// svelte-ignore state_referenced_locally -- formulir dibuat ulang tiap titik ({#key}).
	const initial = point;
	let type = $state<PointType>(initial?.type ?? 'desa');
	let name = $state(initial?.name ?? '');
	let lat = $state<number | null>(initial?.lat ?? null);
	let lng = $state<number | null>(initial?.lng ?? null);
	let capacity = $state<number | null>(initial?.capacity ?? null);
	let occupancy = $state<number | null>(initial?.occupancy ?? null);
	let estimatedTotal = $state<number | null>(initial?.estimatedTotal ?? null);
	let hambatanKind = $state<HambatanKind>(initial?.hambatanKind ?? 'jalan_putus');
	let radiusM = $state<number | null>(initial?.radiusM ?? 50);
	let note = $state(initial?.note ?? '');
	let zoneChecked = $state(false);
	let error = $state('');
	let conflict = $state(false);
	let busy = $state(false);

	const values = $derived({
		name: name.trim(),
		lat: lat ?? NaN,
		lng: lng ?? NaN,
		note: note.trim() || undefined,
		capacity: type === 'posko' ? (capacity ?? undefined) : undefined,
		occupancy: type === 'posko' ? (occupancy ?? undefined) : undefined,
		estimatedTotal:
			type === 'desa' || type === 'area_kritis' ? (estimatedTotal ?? undefined) : undefined,
		hambatanKind: type === 'hambatan' ? hambatanKind : undefined,
		radiusM: type === 'hambatan' ? (radiusM ?? undefined) : undefined
	});
	const zone = $derived(lat === null || lng === null ? undefined : zoneAt({ lat, lng }, rings));
	const unsafe = $derived(type === 'posko' && !!zone && zone >= 2);
	const near = $derived(
		lat === null || lng === null
			? []
			: findDuplicates(titik.points, { id: initial?.id, type, lat, lng }, config.duplicateRadiusM)
	);

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		error = validatePoint({ ...values, type }, config.areaBbox);
		if (!error && unsafe && !zoneChecked) error = 'Centang konfirmasi zona bahaya dulu.';
		if (error) return;
		busy = true;
		try {
			if (initial) await updatePoint(initial.id, values, initial.version);
			else {
				await createPoint({
					id: crypto.randomUUID(),
					type,
					...values,
					capturedAt: new Date().toISOString()
				});
			}
			await titik.sync();
			onclose(`${values.name} disimpan.`);
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Gagal menyimpan.';
			conflict = cause instanceof ApiError && cause.code === 'conflict';
		} finally {
			busy = false;
		}
	}

	async function reload() {
		await titik.reload();
		onclose('Data dimuat ulang.');
	}
</script>

<form class="card stack" novalidate onsubmit={save}>
	<h3>{initial ? `Ubah ${initial.name}` : 'Titik baru'}</h3>
	<label class="field">
		Jenis
		<select bind:value={type} disabled={!!initial}>
			{#each pointTypes as value (value)}
				<option {value}>{typeLabels[value]}</option>
			{/each}
		</select>
	</label>
	<label class="field">
		Nama
		<input maxlength="60" bind:value={name} />
	</label>
	<label class="field">
		Lintang (lat)
		<input type="number" step="any" bind:value={lat} />
	</label>
	<label class="field">
		Bujur (lng)
		<input type="number" step="any" bind:value={lng} />
	</label>

	{#if type === 'posko'}
		<label class="field">
			Kapasitas
			<input type="number" inputmode="numeric" min="1" bind:value={capacity} />
		</label>
		<label class="field">
			Terisi
			<input type="number" inputmode="numeric" min="0" bind:value={occupancy} />
		</label>
	{:else if type === 'hambatan'}
		<label class="field">
			Jenis hambatan
			<select bind:value={hambatanKind}>
				{#each Object.entries(hambatanLabels) as [value, label] (value)}
					<option {value}>{label}</option>
				{/each}
			</select>
		</label>
		<label class="field">
			Radius (meter)
			<input type="number" inputmode="numeric" min="5" max="5000" bind:value={radiusM} />
		</label>
	{:else}
		<label class="field">
			Perkiraan total penghuni
			<input type="number" inputmode="numeric" min="1" bind:value={estimatedTotal} />
		</label>
	{/if}

	<label class="field">
		Catatan
		<input maxlength={NOTE_MAX} bind:value={note} />
	</label>

	{#if near.length}
		<p class="card-inner" role="status">
			<strong>Mungkin ganda:</strong>
			{near.map((item) => item.name).join(', ')} berada dalam {config.duplicateRadiusM} m.
		</p>
	{/if}
	{#if unsafe && zone}
		<label class="check">
			<input type="checkbox" bind:checked={zoneChecked} />
			Lokasi ini berada di zona bahaya resmi ({krbLabels[zone]}). Yakin?
		</label>
	{/if}
	{#if error}<p role="alert"><strong>{error}</strong></p>{/if}
	{#if conflict}
		<button type="button" class="btn" onclick={reload}>Muat ulang</button>
	{/if}
	<button type="submit" class="btn" disabled={busy || conflict}>Simpan</button>
	<button type="button" class="btn btn-secondary" onclick={() => onclose()}>Batal</button>
</form>
