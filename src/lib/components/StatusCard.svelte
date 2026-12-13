<script lang="ts">
	import type { VolcanoStatus } from '#lib/api/types.ts';
	import { formatDateTime } from '#lib/utils/time.ts';
	import TriangleAlert from '~icons/lucide/triangle-alert';
	import Recommendation from './Recommendation.svelte';
	import StateMessage from './StateMessage.svelte';
	import StatusPill from './StatusPill.svelte';
	import { levelStyle } from './status.ts';

	interface Props {
		status: VolcanoStatus | null;
		stale?: boolean;
		loading?: boolean;
		error?: string;
		sample?: boolean;
		onretry?: () => void;
	}

	let { status, stale = false, loading = false, error = '', sample = false, onretry }: Props = $props();
</script>

<section class="status-card card" aria-label="Status gunung">
	{#if status}
		{@const style = levelStyle[status.level]}
		{#if stale}
			<!-- Data lama sengaja TIDAK memakai pita warna penuh agar tidak terbaca sebagai terkini. -->
			<div class="stale">
				<p class="stale-title">
					<TriangleAlert width="22" height="22" aria-hidden="true" />
					Data kedaluwarsa
				</p>
				<p class="muted">Status terakhir yang diketahui, mungkin sudah berubah:</p>
				<StatusPill level={status.level} name={status.name} />
			</div>
		{:else}
			<div class="band" data-level={status.level}>
				<style.icon width="40" height="40" aria-hidden="true" />
				<h2>
					<span class="level">Level {style.roman}</span>
					<span class="name">{status.name}</span>
				</h2>
			</div>
		{/if}
		<div class="body">
			{#if sample}<span class="chip chip-estimate">Data contoh, bukan status sebenarnya</span>{/if}
			<Recommendation
				text={status.recommendation}
				title={stale ? 'Rekomendasi resmi (data lama)' : 'Rekomendasi resmi'}
			/>
			<p class="muted">Diperbarui {formatDateTime(status.updatedAt)}</p>
			{#if error}<p class="muted" role="alert">{error} Menampilkan data tersimpan.</p>{/if}
		</div>
	{:else}
		<div class="body">
			{#if loading}
				<StateMessage kind="loading" title="Memuat status gunung…" />
			{:else}
				<StateMessage kind="error" title="Status belum tersedia">
					<p>{error || 'Data status belum bisa diambil.'} Ikuti arahan petugas di lapangan.</p>
					{#if onretry}
						<button type="button" class="btn btn-secondary" onclick={onretry}>Coba lagi</button>
					{/if}
				</StateMessage>
			{/if}
		</div>
	{/if}
</section>

<style>
	.status-card {
		padding: 0;
		overflow: hidden;
	}
	.band {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 14px var(--card-pad);
	}
	.band[data-level='1'] {
		background: var(--status-1-bg);
		color: var(--status-1-fg);
	}
	.band[data-level='2'] {
		background: var(--status-2-bg);
		color: var(--status-2-fg);
	}
	.band[data-level='3'] {
		background: var(--status-3-bg);
		color: var(--status-3-fg);
	}
	.band[data-level='4'] {
		background: var(--status-4-bg);
		color: var(--status-4-fg);
	}
	h2 {
		display: flex;
		flex-direction: column;
	}
	.level {
		font-size: 0.875rem;
		font-weight: 700;
	}
	.name {
		font-size: 1.75rem;
	}
	.stale {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 6px;
		padding: 14px var(--card-pad);
		background: var(--surface);
		border-bottom: 2px dashed var(--text-2);
	}
	.stale-title {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 1.25rem;
		font-weight: 800;
	}
	.body {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 6px;
		padding: 14px var(--card-pad);
	}
</style>
