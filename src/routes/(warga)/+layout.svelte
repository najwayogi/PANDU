<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import BottomNav from '#lib/components/BottomNav.svelte';
	import DesaPicker from '#lib/components/DesaPicker.svelte';
	import LocationChip from '#lib/components/LocationChip.svelte';
	import { laporan } from '#lib/stores/laporan.svelte.ts';
	import { location } from '#lib/stores/location.svelte.ts';
	import { network } from '#lib/stores/online.svelte.ts';
	import { warga } from '#lib/stores/warga.svelte.ts';
	import Lock from '~icons/lucide/lock';
	import Settings from '~icons/lucide/settings';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(() => {
		location.start();
		const stopReports = laporan.start();
		const timer = setInterval(() => {
			if (document.visibilityState === 'visible') warga.refresh(location.areaId);
		}, 120_000);
		return () => {
			clearInterval(timer);
			stopReports();
		};
	});

	// Muat ulang saat sambungan kembali atau desa terdekat berubah.
	$effect(() => {
		void network.online;
		const area = location.areaId;
		untrack(() => warga.refresh(area));
	});
</script>

<a class="skip-link" href="#konten">Lewati ke konten</a>

<div class="page">
	<header>
		<div class="bar">
			<a class="icon-button" href="/pengaturan" aria-label="Menu pengaturan">
				<Settings width="22" height="22" aria-hidden="true" />
			</a>
			<div class="right">
				<LocationChip label={location.label} onclick={() => (location.pickerOpen = true)} />
				<a class="icon-button" href="/masuk" aria-label="Masuk petugas atau operator">
					<Lock width="22" height="22" aria-hidden="true" />
				</a>
			</div>
		</div>
		<p class="muted">Status terkini</p>
		<h1>Gunung Semeru</h1>
	</header>

	{#if laporan.unsent && page.url.pathname !== '/lapor/saya'}
		<div role="status">
			<a class="card-inner unsent" href="/lapor/saya">
				<strong>{laporan.unsent} laporan belum terkirim</strong>
				<span class="muted">Lihat</span>
			</a>
		</div>
	{/if}

	<main id="konten" tabindex="-1">
		{@render children()}
	</main>
</div>

<BottomNav current={page.url.pathname} />
<DesaPicker />

<style>
	.page {
		max-width: calc(var(--column) + 32px);
		margin: 0 auto;
		padding: 8px 16px
			calc(var(--nav-h) + var(--nav-margin) * 2 + env(safe-area-inset-bottom));
	}
	header {
		margin-bottom: 10px;
	}
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.right {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 8px;
	}
	.icon-button {
		display: flex;
		flex: none;
		align-items: center;
		justify-content: center;
		width: var(--tap);
		height: var(--tap);
		border: 1px solid var(--border);
		border-radius: var(--radius-pill);
		color: var(--text);
	}
	.unsent {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		min-height: var(--tap);
		margin-bottom: 10px;
		border: 2px dashed var(--text);
		color: var(--text);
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
</style>
