<script lang="ts">
	import type { SyncStatus } from '#lib/api/types.ts';
	import Check from '~icons/lucide/check';
	import RefreshCw from '~icons/lucide/refresh-cw';

	let { status }: { status: SyncStatus } = $props();
</script>

<span class="chip" class:pending={status === 'pending'}>
	{#if status === 'synced'}
		<Check width="16" height="16" aria-hidden="true" /> Tersinkron
	{:else}
		<RefreshCw width="16" height="16" aria-hidden="true" /> Belum tersinkron
	{/if}
</span>

<style>
	.pending {
		border: 2px solid var(--text);
		font-weight: 800;
	}
</style>
