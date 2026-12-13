<script lang="ts">
	import { MAX_COUNT, petugas } from '#lib/stores/petugas.svelte.ts';
	import Plus from '~icons/lucide/plus';

	let name = $state('');
	let capacity = $state('');
	let error = $state('');
	let added = $state('');
	let nameInput: HTMLInputElement;

	function submit(event: SubmitEvent) {
		event.preventDefault();
		added = '';
		if (!/^\d{1,6}$/.test(capacity.trim())) error = 'Isi kapasitas maksimal dengan angka.';
		else error = petugas.addPost(name, Number(capacity));
		if (error) return;
		added = `${name.trim()} ditambahkan.`;
		name = '';
		capacity = '';
		nameInput.focus();
	}
</script>

<form class="card" onsubmit={submit} novalidate aria-labelledby="add-post-title">
	<h3 id="add-post-title">Tambah pos pengungsian</h3>

	<label for="post-name">Nama pos</label>
	<input id="post-name" bind:this={nameInput} bind:value={name} maxlength="60" autocomplete="off" />

	<label for="post-capacity">Kapasitas maksimal (jiwa)</label>
	<input
		id="post-capacity"
		type="text"
		inputmode="numeric"
		maxlength={String(MAX_COUNT).length}
		bind:value={capacity}
	/>

	{#if error}<p class="error" role="alert">{error}</p>{/if}
	<button type="submit" class="btn btn-block">
		<Plus width="20" height="20" aria-hidden="true" />
		Tambah pos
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
	label,
	.error {
		font-weight: 700;
		font-size: 0.875rem;
	}
	input {
		width: 100%;
	}
	button {
		margin-top: 6px;
	}
</style>
