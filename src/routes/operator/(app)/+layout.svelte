<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import AttributionFooter from '#lib/components/AttributionFooter.svelte';
	import StatusPill from '#lib/components/StatusPill.svelte';
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { network } from '#lib/stores/online.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { warga } from '#lib/stores/warga.svelte.ts';
	import { formatDateTime } from '#lib/utils/time.ts';
	import Inbox from '~icons/lucide/inbox';
	import LogOut from '~icons/lucide/log-out';
	import Map from '~icons/lucide/map';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const items = [
		{ href: '/operator/verifikasi', label: 'Verifikasi', icon: Inbox },
		{ href: '/operator/peta', label: 'Peta', icon: Map }
	];

	function refresh() {
		void titik.open('operator');
		void warga.loadStatus();
	}

	onMount(() => {
		const timer = setInterval(() => {
			if (document.visibilityState === 'visible') refresh();
		}, 20_000);
		return () => clearInterval(timer);
	});

	$effect(() => {
		void network.online;
		untrack(refresh);
	});

	$effect(() => {
		if (session.isValid(clock.now)) return;
		titik.forget();
		void goto(session.expired ? '/masuk?sesi=habis' : '/masuk', { replace: true });
	});

	async function signOut() {
		titik.forget();
		await session.signOut();
	}
</script>

{#if session.current}
	<a class="skip-link" href="#konten">Lewati ke konten</a>
	<div class="shell">
		<aside>
			<p class="brand">PANDU Operator</p>
			<nav aria-label="Menu operator">
				{#each items as item (item.href)}
					<a href={item.href} aria-current={page.url.pathname === item.href ? 'page' : undefined}>
						<item.icon width="22" height="22" aria-hidden="true" />
						{item.label}
					</a>
				{/each}
			</nav>
			<button type="button" class="btn btn-secondary" onclick={signOut}>
				<LogOut width="20" height="20" aria-hidden="true" />
				Keluar
			</button>
		</aside>

		<div class="page">
			<header>
				<h1>{session.current.displayName}</h1>
				<div class="row">
					{#if warga.status}
						<StatusPill level={warga.status.level} name={warga.status.name} />
						<span class="muted">Diperbarui {formatDateTime(warga.status.updatedAt)}</span>
					{:else}
						<span class="chip">Status belum tersedia</span>
					{/if}
				</div>
			</header>
			<main id="konten" tabindex="-1">
				{@render children()}
			</main>
			<AttributionFooter updatedAt={warga.status?.updatedAt ?? null} />
		</div>
	</div>
{/if}

<style>
	aside {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 12px 16px;
		border-bottom: 1px solid var(--border);
	}
	.brand {
		font-weight: 800;
		margin-right: auto;
	}
	nav {
		display: flex;
		gap: 4px;
	}
	nav a {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: var(--tap);
		padding: 0 14px;
		border-radius: var(--radius-pill);
		color: var(--text-2);
		font-weight: 600;
		text-decoration: none;
	}
	nav a[aria-current='page'] {
		background: var(--primary-tint);
		color: var(--primary);
		font-weight: 800;
	}
	.page {
		width: 100%;
		max-width: 1280px;
		margin: 0 auto;
		padding: 16px;
	}
	header {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin-bottom: var(--gap);
	}
	h1 {
		font-size: 1.25rem;
		overflow-wrap: anywhere;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	main:focus {
		outline: none;
	}
	.skip-link {
		position: absolute;
		left: 8px;
		top: -100px;
		z-index: 30;
		padding: 12px 16px;
		background: var(--bg);
		font-weight: 700;
	}
	.skip-link:focus {
		top: 8px;
	}
	@media (min-width: 1024px) {
		.shell {
			display: grid;
			grid-template-columns: 240px minmax(0, 1fr);
			min-height: 100dvh;
		}
		aside {
			position: sticky;
			top: 0;
			align-self: start;
			flex-direction: column;
			flex-wrap: nowrap;
			align-items: stretch;
			height: 100dvh;
			padding: 20px 12px;
			border-right: 1px solid var(--border);
			border-bottom: none;
		}
		.brand {
			margin: 0 0 8px;
			padding: 0 12px;
		}
		nav {
			flex-direction: column;
		}
		.page {
			padding: 24px 32px;
		}
	}
</style>
