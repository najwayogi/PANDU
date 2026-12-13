<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { subscribeChanges } from '#lib/api/client.ts';
	import AttributionFooter from '#lib/components/AttributionFooter.svelte';
	import LogoutDialog from '#lib/components/LogoutDialog.svelte';
	import StatusPill from '#lib/components/StatusPill.svelte';
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { dasbor } from '#lib/stores/dasbor.svelte.ts';
	import { network } from '#lib/stores/online.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { warga } from '#lib/stores/warga.svelte.ts';
	import { LAG_MINUTES, laggingOfficers } from '#lib/utils/dasbor.ts';
	import { formatDateTime } from '#lib/utils/time.ts';
	import ClipboardList from '~icons/lucide/clipboard-list';
	import History from '~icons/lucide/history';
	import ListTodo from '~icons/lucide/list-todo';
	import MapPin from '~icons/lucide/map-pin';
	import Menu from '~icons/lucide/menu';
	import MessageSquare from '~icons/lucide/message-square';
	import Settings from '~icons/lucide/settings';
	import Users from '~icons/lucide/users';
	import UsersRound from '~icons/lucide/users-round';
	import Inbox from '~icons/lucide/inbox';
	import LogOut from '~icons/lucide/log-out';
	import Map from '~icons/lucide/map';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const items = [
		{ href: '/operator/tindakan', label: 'Perlu tindakan', icon: ListTodo },
		{ href: '/operator/peta', label: 'Peta komando', icon: Map },
		{ href: '/operator/verifikasi', label: 'Verifikasi', icon: Inbox },
		{ href: '/operator/evakuasi', label: 'Progres evakuasi', icon: UsersRound },
		{ href: '/operator/petugas', label: 'Petugas', icon: Users },
		{ href: '/operator/lokasi', label: 'Lokasi & titik', icon: MapPin },
		{ href: '/operator/penugasan', label: 'Penugasan', icon: ClipboardList },
		{ href: '/operator/instruksi', label: 'Instruksi', icon: MessageSquare },
		{ href: '/operator/log', label: 'Log aktivitas', icon: History },
		{ href: '/operator/pengaturan', label: 'Pengaturan', icon: Settings }
	];

	let menuOpen = $state(false);
	let confirming = $state(false);
	afterNavigate(() => (menuOpen = false));

	const online = $derived(
		dasbor.accounts.filter((account) => account.state === 'aktif' && account.online).length
	);
	const lagging = $derived(laggingOfficers(dasbor.accounts, clock.now));

	function refresh() {
		void titik.open('operator');
		void warga.loadStatus();
		void dasbor.load();
	}

	onMount(() => subscribeChanges(refresh));

	$effect(() => {
		void network.online;
		untrack(refresh);
	});

	$effect(() => {
		if (session.isValid(clock.now)) return;
		titik.forget();
		dasbor.forget();
		void goto(session.expired ? '/masuk?sesi=habis' : '/masuk', { replace: true });
	});

	async function signOut() {
		titik.forget();
		dasbor.forget();
		await session.signOut();
	}
</script>

{#if session.current}
	<a class="skip-link" href="#konten">Lewati ke konten</a>
	<div class="shell">
		<aside>
			<p class="brand">PANDU Operator</p>
			<button
				type="button"
				class="btn btn-secondary menu-toggle"
				aria-expanded={menuOpen}
				aria-controls="menu-operator"
				onclick={() => (menuOpen = !menuOpen)}
			>
				<Menu width="20" height="20" aria-hidden="true" />
				Menu
			</button>
			<nav id="menu-operator" aria-label="Menu operator" class:open={menuOpen}>
				{#each items as item (item.href)}
					<a href={item.href} aria-current={page.url.pathname === item.href ? 'page' : undefined}>
						<item.icon width="22" height="22" aria-hidden="true" />
						{item.label}
					</a>
				{/each}
			</nav>
			<button type="button" class="btn btn-secondary keluar" aria-haspopup="dialog" onclick={() => (confirming = true)}>
				<LogOut width="20" height="20" aria-hidden="true" />
				Keluar
			</button>
		</aside>
		<LogoutDialog bind:open={confirming} onconfirm={signOut}>Keluar dari area operator?</LogoutDialog>

		<div class="page">
			<h1>{session.current.displayName}</h1>
			<header aria-label="Ringkasan situasi">
				{#if warga.status}
					<span class="muted">Status resmi (MAGMA)</span>
					<StatusPill level={warga.status.level} name={warga.status.name} />
					<span class="muted">Diperbarui {formatDateTime(warga.status.updatedAt)}</span>
				{:else}
					<span class="chip">Status belum tersedia</span>
				{/if}
				{#if dasbor.loaded}
					<span class="chip">{online} petugas online</span>
					<span class="chip" class:alert={lagging.length}>
						{lagging.length
							? `${lagging.length} petugas tertinggal > ${LAG_MINUTES} menit`
							: 'Tidak ada petugas tertinggal'}
					</span>
				{/if}
			</header>
			{#if dasbor.error}<p class="card-inner" role="alert">{dasbor.error}</p>{/if}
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
		display: none;
		order: 1;
		flex-direction: column;
		width: 100%;
		gap: 2px;
	}
	nav.open {
		display: flex;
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
		min-width: 0;
		margin: 0 auto;
		padding: 16px;
	}
	header {
		position: sticky;
		top: 0;
		z-index: 20;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		margin-bottom: var(--gap);
		padding: 8px 0;
		background: var(--bg);
		border-bottom: 1px solid var(--border);
	}
	.alert {
		border: 2px solid var(--text);
		font-weight: 800;
	}
	h1 {
		font-size: 1.25rem;
		overflow-wrap: anywhere;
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
			overflow-y: auto;
			padding: 20px 12px;
			border-right: 1px solid var(--border);
			border-bottom: none;
		}
		.brand {
			margin: 0 0 8px;
			padding: 0 12px;
		}
		.menu-toggle {
			display: none;
		}
		nav {
			display: flex;
			order: 0;
		}
		.page {
			padding: 24px 32px;
		}
	}
</style>
