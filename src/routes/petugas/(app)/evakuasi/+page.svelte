<script lang="ts">
	import AddDesaForm from '#lib/components/AddDesaForm.svelte';
	import AddPostForm from '#lib/components/AddPostForm.svelte';
	import EvacuationCard from '#lib/components/EvacuationCard.svelte';
	import PostCard from '#lib/components/PostCard.svelte';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import { petugas } from '#lib/stores/petugas.svelte.ts';

	const views = [
		{ id: 'desa', label: 'Desa' },
		{ id: 'pos', label: 'Pos pengungsian' }
	] as const;
	let view = $state<(typeof views)[number]['id']>('desa');
</script>

<svelte:head>
	<title>Evakuasi — PANDU</title>
</svelte:head>

<div class="stack">
	<div>
		<h2>Evakuasi</h2>
		<p class="muted">
			{view === 'desa'
				? 'Diurutkan menurut prioritas zona: KRB III, lalu II, lalu I.'
				: 'Atur kapasitas maksimal dan jumlah pengungsi tiap pos.'}
		</p>
		<p class="muted">
			Catatan di layar ini belum masuk dashboard operator. Untuk lokasi yang ditugaskan, catat di
			tab Tugas.
		</p>
	</div>

	<div class="switch" role="group" aria-label="Tampilan evakuasi">
		{#each views as item (item.id)}
			<button
				type="button"
				class={['btn', view !== item.id && 'btn-secondary']}
				aria-pressed={view === item.id}
				onclick={() => (view = item.id)}
			>
				{item.label}
			</button>
		{/each}
	</div>

	{#if view === 'desa'}
		<AddDesaForm />

		{#if petugas.ranked.length}
			<div class="grid">
				{#each petugas.ranked as location (location.id)}
					<EvacuationCard {location} />
				{/each}
			</div>
		{:else if petugas.loading}
			<StateMessage kind="loading" title="Memuat daftar desa…" />
		{:else}
			<StateMessage
				kind={petugas.error ? 'error' : 'empty'}
				title={petugas.error ? 'Daftar desa belum bisa dimuat' : 'Belum ada desa'}
			>
				{petugas.error || 'Tambahkan desa lewat formulir di atas.'}
			</StateMessage>
		{/if}
	{:else}
		<AddPostForm />

		{#if petugas.posts.length}
			<div class="grid">
				{#each petugas.posts as post (post.id)}
					<PostCard {post} />
				{/each}
			</div>
		{:else if petugas.loading}
			<StateMessage kind="loading" title="Memuat daftar pos…" />
		{:else}
			<StateMessage
				kind={petugas.error ? 'error' : 'empty'}
				title={petugas.error ? 'Daftar pos belum bisa dimuat' : 'Belum ada pos'}
			>
				{petugas.error || 'Tambahkan pos lewat formulir di atas.'}
			</StateMessage>
		{/if}
	{/if}
</div>

<style>
	.switch {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		max-width: 560px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
		align-items: start;
		gap: var(--gap);
	}
</style>
