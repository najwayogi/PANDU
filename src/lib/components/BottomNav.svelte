<script lang="ts" module>
	import type { Component } from 'svelte';
	import House from '~icons/lucide/house';
	import Map from '~icons/lucide/map';
	import PhoneCall from '~icons/lucide/phone-call';

	export interface NavItem {
		href: string;
		label: string;
		icon: Component<{ width?: string; height?: string; 'aria-hidden'?: 'true' }>;
		/** Halaman lain yang termasuk tab ini. */
		also?: string[];
	}

	export const isActive = (item: NavItem, current: string) =>
		[item.href, ...(item.also ?? [])].some(
			(href) => current === href || current.startsWith(`${href}/`)
		);

	export const wargaNav: NavItem[] = [
		{ href: '/beranda', label: 'Beranda', icon: House },
		{ href: '/peta', label: 'Peta', icon: Map },
		{ href: '/bantuan', label: 'Bantuan', icon: PhoneCall }
	];
</script>

<script lang="ts">
	let { current, items = wargaNav }: { current: string; items?: NavItem[] } = $props();
</script>

<nav aria-label="Menu utama">
	<ul>
		{#each items as item (item.href)}
			{@const active = isActive(item, current)}
			<li>
				<a href={item.href} aria-current={active ? 'page' : undefined}>
					<item.icon width="24" height="24" aria-hidden="true" />
					<span>{item.label}</span>
				</a>
			</li>
		{/each}
	</ul>
</nav>

<style>
	nav {
		position: fixed;
		z-index: 20;
		left: var(--nav-margin);
		right: var(--nav-margin);
		bottom: calc(var(--nav-margin) + env(safe-area-inset-bottom));
		max-width: var(--column);
		margin: 0 auto;
		padding: 6px;
		border: 1px solid var(--border);
		border-radius: 28px;
		background: var(--bg);
		box-shadow: var(--shadow-card);
	}
	ul {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: minmax(0, 1fr);
		gap: 4px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	a {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		min-width: 0;
		overflow-wrap: anywhere;
		text-align: center;
		line-height: 1.2;
		min-height: calc(var(--nav-h) - 14px);
		border-radius: 22px;
		color: var(--text-2);
		font-size: 0.8125rem;
		font-weight: 600;
		text-decoration: none;
	}
	a[aria-current='page'] {
		background: var(--primary-tint);
		color: var(--primary);
		font-weight: 800;
	}
</style>
