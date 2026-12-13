<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import AttributionFooter from '#lib/components/AttributionFooter.svelte';
	import BottomNav, { type NavItem } from '#lib/components/BottomNav.svelte';
	import StatusPill from '#lib/components/StatusPill.svelte';
	import { config } from '#lib/api/config.ts';
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { network } from '#lib/stores/online.svelte.ts';
	import { petugas } from '#lib/stores/petugas.svelte.ts';
	import { session } from '#lib/stores/session.svelte.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { warga } from '#lib/stores/warga.svelte.ts';
	import { isStale } from '#lib/utils/time.ts';
	import ClipboardCheck from '~icons/lucide/clipboard-check';
	import LogOut from '~icons/lucide/log-out';
	import Map from '~icons/lucide/map';
	import MapPin from '~icons/lucide/map-pin';
	import MessageCircle from '~icons/lucide/message-circle';
	import RefreshCw from '~icons/lucide/refresh-cw';
	import Users from '~icons/lucide/users';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const items: NavItem[] = [
		{ href: '/petugas/peta', label: 'Peta', icon: Map },
		{ href: '/petugas/evakuasi', label: 'Evakuasi', icon: Users },
		{ href: '/petugas/lokasi', label: 'Lokasi', icon: MapPin },
		{ href: '/petugas/sop', label: 'SOP', icon: ClipboardCheck },
		{ href: '/petugas/pesan', label: 'Kirim Pesan', icon: MessageCircle }
	];

	let confirming = $state(false);

	const stale = $derived(
		!!warga.status && isStale(warga.status.updatedAt, config.staleMinutes, clock.now)
	);

	const unsent = $derived(petugas.pending + titik.pending);

	function refresh() {
		void petugas.sync();
		if (titik.role === 'petugas') void titik.sync();
		else void titik.open('petugas');
		void warga.loadStatus();
	}

	onMount(() => {
		const timer = setInterval(() => {
			if (document.visibilityState === 'visible') refresh();
		}, 30_000);
		return () => clearInterval(timer);
	});

	// Muat saat pertama dibuka dan setiap sambungan berubah (antrean dikirim saat kembali online).
	$effect(() => {
		void network.online;
		untrack(refresh);
	});

	// Sesi habis atau keluar: kembali ke layar masuk.
	$effect(() => {
		if (session.isValid(clock.now)) return;
		petugas.forget();
		titik.forget();
		void goto(session.expired ? '/masuk?sesi=habis' : '/masuk', { replace: true });
	});

	async function signOut() {
		confirming = false;
		petugas.forget();
		titik.forget();
		await session.signOut();
	}
</script>

{#if session.current}
	<a class="skip-link" href="#konten">Lewati ke konten</a>

	<div class="shell">
		<aside>
			<p class="brand">PANDU Petugas</p>
			<nav aria-label="Menu petugas">
				{#each items as item (item.href)}
					<a href={item.href} aria-current={page.url.pathname === item.href ? 'page' : undefined}>
						<item.icon width="22" height="22" aria-hidden="true" />
						{item.label}
					</a>
				{/each}
			</nav>
		</aside>

		<div class="page">
			<header>
				<div class="bar">
					<div>
						<p class="muted">Area petugas</p>
						<h1>{session.current.displayName}</h1>
					</div>
					<button
						type="button"
						class="btn btn-secondary"
						aria-expanded={confirming}
						onclick={() => (confirming = !confirming)}
					>
						<LogOut width="20" height="20" aria-hidden="true" />
						Keluar
					</button>
				</div>

				{#if confirming}
					<div class="card-inner confirm" role="alertdialog" aria-label="Konfirmasi keluar">
						<p>
							{#if unsent}
								<strong>{unsent} catatan belum terkirim.</strong> Catatan tetap tersimpan di
								perangkat ini dan dikirim saat Anda masuk lagi.
							{:else}
								Keluar dari area petugas?
							{/if}
						</p>
						<div class="row">
							<button type="button" class="btn" onclick={signOut}>Ya, keluar</button>
							<button type="button" class="btn btn-secondary" onclick={() => (confirming = false)}>
								Batal
							</button>
						</div>
					</div>
				{/if}

				<div class="row">
					{#if warga.status}
						<StatusPill level={warga.status.level} name={warga.status.name} />
						{#if stale}<strong class="stale">Data status kedaluwarsa</strong>{/if}
					{:else}
						<span class="chip">Status belum tersedia</span>
					{/if}
					<span class="chip" role="status">
						{unsent ? `${unsent} belum tersinkron` : 'Semua tersinkron'}
					</span>
					<button type="button" class="chip sync" onclick={refresh} disabled={petugas.loading}>
						<RefreshCw width="16" height="16" aria-hidden="true" />
						Sinkronkan
					</button>
				</div>

				{#if petugas.error}
					<p class="card-inner" role="alert">
						{petugas.error}
						{#if petugas.loaded}Menampilkan data tersimpan.{/if}
					</p>
				{/if}
			</header>

			<main id="konten" tabindex="-1">
				{@render children()}
			</main>

			<AttributionFooter updatedAt={warga.status?.updatedAt ?? null} />
		</div>
	</div>

	<div class="tabs">
		<BottomNav current={page.url.pathname} {items} />
	</div>
{/if}

<style>
	aside {
		display: none;
	}
	.page {
		max-width: 760px;
		margin: 0 auto;
		padding: 12px 16px
			calc(var(--nav-h) + var(--nav-margin) * 2 + env(safe-area-inset-bottom));
	}
	header {
		display: flex;
		flex-direction: column;
		gap: 10px;
		margin-bottom: var(--gap);
	}
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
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
	.confirm {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.sync {
		min-height: var(--tap);
		cursor: pointer;
	}
	.stale {
		font-size: 0.875rem;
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
		border-radius: var(--radius-inner);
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
			display: flex;
			flex-direction: column;
			gap: 16px;
			height: 100dvh;
			padding: 20px 12px;
			border-right: 1px solid var(--border);
		}
		.brand {
			padding: 0 12px;
			font-weight: 800;
		}
		nav {
			display: flex;
			flex-direction: column;
			gap: 4px;
		}
		nav a {
			display: flex;
			align-items: center;
			gap: 12px;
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
			max-width: 1120px;
			padding: 24px 32px;
		}
		.tabs {
			display: none;
		}
	}
</style>
