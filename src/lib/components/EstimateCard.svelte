<script lang="ts">
	import type { ImpactEstimate } from '#lib/api/types.ts';
	import { formatDateTime, remainingRange } from '#lib/utils/time.ts';
	import StateMessage from './StateMessage.svelte';

	interface Props {
		estimate: ImpactEstimate | null;
		/** false bila posisi pengguna belum diketahui. */
		hasLocation: boolean;
		/** Posisi di luar wilayah yang dicakup aplikasi. */
		outOfArea?: boolean;
		stale?: boolean;
		loading?: boolean;
		error?: string;
		now?: number;
	}

	let {
		estimate,
		hasLocation,
		outOfArea = false,
		stale = false,
		loading = false,
		error = '',
		now = Date.now()
	}: Props = $props();

	const range = $derived(
		estimate
			? remainingRange(estimate.minMinutes, estimate.maxMinutes, estimate.computedAt, now)
			: null
	);
</script>

<section class="estimate card" aria-labelledby="estimate-title">
	<header>
		<h2 id="estimate-title">Estimasi Dampak Awal</h2>
		<span class="chip chip-estimate">Estimasi</span>
	</header>

	{#if loading && !estimate}
		<StateMessage kind="loading" title="Menghitung estimasi…" />
	{:else if !hasLocation}
		<StateMessage title="Lokasi belum diketahui">
			<p>Aktifkan lokasi atau pilih desa agar estimasi bisa ditampilkan.</p>
		</StateMessage>
	{:else if outOfArea}
		<StateMessage title="Di luar wilayah cakupan">
			<p>Estimasi hanya untuk sekitar sektor tenggara Semeru. Ikuti arahan petugas setempat.</p>
		</StateMessage>
	{:else if error && !estimate}
		<StateMessage kind="error" title="Estimasi tidak tersedia">
			<p>{error} Ikuti arahan petugas di lapangan.</p>
		</StateMessage>
	{:else if !estimate || !range}
		<StateMessage title="Tidak ada kejadian aktif di aplikasi">
			<p>Ini bukan tanda aman. Tetap waspada dan ikuti arahan petugas.</p>
		</StateMessage>
	{:else if stale}
		<StateMessage title="Data kedaluwarsa">
			<p>
				Estimasi dihitung {formatDateTime(estimate.computedAt)} dan tidak berlaku lagi. Ikuti arahan
				petugas.
			</p>
		</StateMessage>
	{:else if range.passed}
		<p class="range">Waktu perkiraan sudah terlewati</p>
		<p class="muted">Bahaya bisa sudah tiba. Segera ikuti arahan petugas.</p>
	{:else}
		<p class="range" role="timer">± {range.min}–{range.max} menit</p>
		<p class="muted">Dihitung {formatDateTime(estimate.computedAt)}</p>
	{/if}

	{#if error && estimate && hasLocation && !outOfArea}
		<p class="muted" role="alert">Tidak bisa memperbarui. Menampilkan hitungan terakhir.</p>
	{/if}

	<p class="disclaimer">
		Estimasi simulasi aliran lava/lahar. Tidak mencakup awan panas, gas, dan abu. Bukan prakiraan
		resmi.
	</p>
</section>

<style>
	.estimate {
		display: flex;
		flex-direction: column;
		gap: 6px;
		border: 2px dashed var(--estimate);
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.range {
		color: var(--estimate);
		font-size: 1.75rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		line-height: 1.2;
	}
	.disclaimer {
		color: var(--text-2);
		font-size: 0.8125rem;
	}
</style>
