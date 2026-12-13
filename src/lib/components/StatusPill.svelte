<script lang="ts">
	import type { AlertLevel } from '#lib/api/types.ts';
	import { levelStyle } from './status.ts';

	let { level, name }: { level: AlertLevel; name: string } = $props();

	const style = $derived(levelStyle[level]);
</script>

<span class="pill" data-level={level}>
	<style.icon width="18" height="18" aria-hidden="true" />
	Level {style.roman} {name}
</span>

<style>
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 14px;
		border-radius: var(--radius-pill);
		font-size: 0.875rem;
		font-weight: 800;
	}
	[data-level='1'] {
		background: var(--status-1-bg);
		color: var(--status-1-fg);
	}
	[data-level='2'] {
		background: var(--status-2-bg);
		color: var(--status-2-fg);
	}
	[data-level='3'] {
		background: var(--status-3-bg);
		color: var(--status-3-fg);
	}
	[data-level='4'] {
		background: var(--status-4-bg);
		color: var(--status-4-fg);
	}
</style>
