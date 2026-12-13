<script lang="ts">
	import Checklist from '#lib/components/Checklist.svelte';
	import ProgressRing from '#lib/components/ProgressRing.svelte';
	import { sopGroups } from '#lib/data/sop.ts';
	import { readStorage, writeStorage } from '#lib/utils/storage.ts';

	const KEY = 'pandu.sop';
	const isIds = (v: unknown): v is string[] =>
		Array.isArray(v) && v.every((id) => typeof id === 'string');

	const all = sopGroups.flatMap((group) => group.items);

	let checked = $state<string[]>(
		readStorage<string[]>(KEY, [], isIds).filter((id) => all.some((item) => item.id === id))
	);
	let saveFailed = $state(false);
	let confirming = $state(false);

	function save(next: string[]) {
		checked = next;
		saveFailed = !writeStorage(KEY, next);
	}
</script>

<svelte:head>
	<title>SOP — PANDU</title>
</svelte:head>

<div class="stack">
	<section class="card summary" aria-labelledby="sop-title">
		<div>
			<h2 id="sop-title">SOP</h2>
			<p class="muted">{checked.length} dari {all.length} langkah selesai di perangkat ini.</p>
			<span class="chip chip-estimate">Validasi dengan BPBD</span>
		</div>
		<ProgressRing value={checked.length / all.length} label="Progres SOP" />
	</section>

	{#if saveFailed}
		<p class="card-inner" role="alert">Progres tidak bisa disimpan di perangkat ini.</p>
	{/if}

	<div class="grid">
		{#each sopGroups as group (group.id)}
			<Checklist title={group.title} items={group.items} {checked} onchange={save} />
		{/each}
	</div>

	{#if confirming}
		<div class="card-inner confirm" role="alertdialog" aria-label="Konfirmasi hapus centang">
			<p>Hapus semua centang SOP di perangkat ini?</p>
			<button
				type="button"
				class="btn btn-block"
				onclick={() => {
					save([]);
					confirming = false;
				}}>Ya, mulai ulang</button
			>
			<button type="button" class="btn btn-secondary btn-block" onclick={() => (confirming = false)}>
				Batal
			</button>
		</div>
	{:else}
		<button
			type="button"
			class="btn btn-secondary btn-block"
			disabled={checked.length === 0}
			onclick={() => (confirming = true)}
		>
			Mulai ulang checklist
		</button>
	{/if}
</div>

<style>
	.summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
		align-items: start;
		gap: var(--gap);
	}
	.confirm {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
</style>
