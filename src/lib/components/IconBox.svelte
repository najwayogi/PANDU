<script lang="ts">
	import type { Component } from 'svelte';

	interface Props {
		icon: Component<{ width?: string; height?: string; 'aria-hidden'?: 'true' }>;
		size?: 'md' | 'lg' | 'xl';
		tone?: 'primary' | 'neutral' | 'estimate';
	}

	let { icon: Icon, size = 'md', tone = 'primary' }: Props = $props();

	const iconSize = $derived({ md: '24', lg: '32', xl: '56' }[size]);
</script>

<span class="icon-box {size} {tone}">
	<Icon width={iconSize} height={iconSize} aria-hidden="true" />
</span>

<style>
	.icon-box {
		display: inline-flex;
		flex: none;
		align-items: center;
		justify-content: center;
		border-radius: var(--radius-icon);
	}
	.md {
		width: 48px;
		height: 48px;
	}
	.lg {
		width: 64px;
		height: 64px;
	}
	.xl {
		width: 112px;
		height: 112px;
		border-radius: var(--radius-card);
	}
	.primary {
		background: var(--primary-tint);
		color: var(--primary);
	}
	.neutral {
		background: var(--surface);
		color: var(--text);
	}
	.estimate {
		border: 1.5px dashed var(--estimate);
		color: var(--estimate);
	}
</style>
