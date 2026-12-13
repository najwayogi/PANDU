<script lang="ts">
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { network } from '#lib/stores/online.svelte.ts';
	import { offlineMap } from '#lib/stores/offline-map.svelte.ts';
	import { formatDateTime } from '#lib/utils/time.ts';
	import Download from '~icons/lucide/download';
	import TriangleAlert from '~icons/lucide/triangle-alert';
	import IconBox from './IconBox.svelte';
	import ProgressRing from './ProgressRing.svelte';

	const expired = $derived(offlineMap.isExpired(clock.now));
	const downloading = $derived(offlineMap.progress !== null);
</script>

<section class="panel card" aria-labelledby="offline-map-title">
	<header>
		<IconBox icon={Download} />
		<div>
			<h2 id="offline-map-title">Peta offline</h2>
			<p class="muted">Sektor tenggara · [n] MB</p>
		</div>
		{#if downloading}
			<ProgressRing value={offlineMap.progress ?? 0} label="Progres unduhan peta" size={60} />
		{/if}
	</header>

	<span class="chip chip-estimate">Simulasi: peta dasar belum benar-benar tersimpan</span>

	{#if offlineMap.downloadedAt}
		<p>Diunduh {formatDateTime(offlineMap.downloadedAt)}</p>
		{#if expired}
			<p class="expired">
				<TriangleAlert width="18" height="18" aria-hidden="true" />
				Peta kedaluwarsa. Perbarui saat ada sinyal.
			</p>
		{/if}
	{:else}
		<p class="muted">Belum diunduh.</p>
	{/if}

	{#if downloading}
		<button type="button" class="btn btn-secondary btn-block" onclick={() => offlineMap.cancel()}>
			Batalkan
		</button>
	{:else}
		<button
			type="button"
			class="btn btn-block"
			onclick={() => offlineMap.download()}
			disabled={!network.online}
		>
			{offlineMap.downloadedAt ? 'Perbarui peta' : 'Unduh peta'}
		</button>
		{#if !network.online}<p class="muted">Sambungkan internet untuk mengunduh.</p>{/if}
		{#if offlineMap.downloadedAt}
			<button type="button" class="btn btn-secondary btn-block" onclick={() => offlineMap.remove()}>
				Hapus peta tersimpan
			</button>
		{/if}
	{/if}
</section>

<style>
	.panel {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 10px;
	}
	header {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
	}
	header div {
		flex: 1;
	}
	.expired {
		display: flex;
		align-items: center;
		gap: 8px;
		font-weight: 700;
	}
</style>
