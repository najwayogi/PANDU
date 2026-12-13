<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		/** 'error' dibacakan segera oleh pembaca layar. */
		kind?: 'loading' | 'empty' | 'error';
		children?: Snippet;
	}

	let { title, kind = 'empty', children }: Props = $props();
</script>

<div class="state" role={kind === 'error' ? 'alert' : 'status'} aria-busy={kind === 'loading'}>
	<strong>{title}</strong>
	{#if children}<div class="muted">{@render children()}</div>{/if}
</div>

<style>
	.state {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 8px;
	}
</style>
