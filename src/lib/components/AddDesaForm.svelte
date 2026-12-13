<script lang="ts">
	import type { KrbZone } from '#lib/api/types.ts';
	import { krbLabels } from '#lib/data/peta-contoh.ts';
	import { MAX_COUNT, petugas } from '#lib/stores/petugas.svelte.ts';
	import Plus from '~icons/lucide/plus';

	let name = $state('');
	let krb = $state('');
	let estimate = $state('');
	let error = $state('');
	let added = $state('');
	let nameInput: HTMLInputElement;

	/** Desa dan level KRB dipilih dulu, baru jumlah warga bisa diisi. */
	const ready = $derived(name.trim().length >= 2 && krb !== '');

	function submit(event: SubmitEvent) {
		event.preventDefault();
		added = '';
		const level = ([3, 2, 1] as KrbZone[]).find((zone) => String(zone) === krb);
		if (name.trim().length < 2) error = 'Isi nama desa dulu.';
		else if (!level) error = 'Pilih level KRB dulu.';
		else if (!/^\d{1,6}$/.test(estimate.trim())) error = 'Isi perkiraan jumlah warga dengan angka.';
		else error = petugas.addLocation(name, level, Number(estimate));
		if (error) return;
		added = `${name.trim()} ditambahkan.`;
		name = '';
		krb = '';
		estimate = '';
		nameInput.focus();
	}
</script>

<form class="card" onsubmit={submit} novalidate aria-labelledby="add-desa-title">
	<h3 id="add-desa-title">Tambah desa</h3>

	<label for="desa-name">1. Nama desa</label>
	<input id="desa-name" bind:this={nameInput} bind:value={name} maxlength="60" autocomplete="off" />

	<label for="desa-krb">2. Level KRB</label>
	<select id="desa-krb" bind:value={krb}>
		<option value="">Pilih level KRB</option>
		{#each [3, 2, 1] as const as zone (zone)}
			<option value={String(zone)}>{krbLabels[zone]}</option>
		{/each}
	</select>

	<label for="desa-estimate">3. Perkiraan jumlah warga (jiwa)</label>
	<input
		id="desa-estimate"
		type="text"
		inputmode="numeric"
		maxlength={String(MAX_COUNT).length}
		bind:value={estimate}
		disabled={!ready}
		aria-describedby={ready ? undefined : 'desa-hint'}
	/>
	{#if !ready}<p class="muted" id="desa-hint">Isi nama desa dan pilih level KRB dulu.</p>{/if}

	{#if error}<p class="error" role="alert">{error}</p>{/if}
	<button type="submit" class="btn btn-block">
		<Plus width="20" height="20" aria-hidden="true" />
		Tambah desa
	</button>
	<p role="status" class="muted">{added}</p>
</form>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 8px;
		max-width: 560px;
	}
	label {
		font-weight: 700;
		font-size: 0.875rem;
	}
	input,
	select {
		width: 100%;
	}
	input:disabled {
		opacity: 0.5;
	}
	.error {
		font-size: 0.875rem;
		font-weight: 700;
	}
	button {
		margin-top: 6px;
	}
</style>
