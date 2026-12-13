<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import ChevronDown from '~icons/lucide/chevron-down';
	import IconBox from './IconBox.svelte';

	interface Props {
		title: string;
		icon: Component<{ width?: string; height?: string; 'aria-hidden'?: 'true' }>;
		open?: boolean;
		children: Snippet;
	}

	let { title, icon, open = false, children }: Props = $props();
</script>

<!-- <details> bawaan browser: dukungan keyboard dan pembaca layar tanpa skrip tambahan. -->
<details class="accordion card" {open}>
	<summary>
		<IconBox {icon} />
		<span class="title">{title}</span>
		<span class="chevron"><ChevronDown width="22" height="22" aria-hidden="true" /></span>
	</summary>
	<div class="content">{@render children()}</div>
</details>

<style>
	.accordion {
		padding: 0;
	}
	summary {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: var(--card-pad);
		border-radius: var(--radius-card);
		list-style: none;
		cursor: pointer;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.title {
		flex: 1;
		font-weight: 800;
	}
	.chevron {
		display: flex;
		transition: transform 0.2s;
	}
	details[open] .chevron {
		transform: rotate(180deg);
	}
	.content {
		padding: 0 var(--card-pad) var(--card-pad);
	}
</style>
