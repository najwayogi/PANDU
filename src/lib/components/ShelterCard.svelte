<script lang="ts">
	import type { Shelter } from '#lib/api/types.ts';
	import { formatDistance } from '#lib/utils/geo.ts';
	import Navigation from '~icons/lucide/navigation';
	import Tent from '~icons/lucide/tent';
	import IconBox from './IconBox.svelte';
	import StateMessage from './StateMessage.svelte';

	interface Props {
		shelter: Shelter | null;
		hasLocation?: boolean;
		loading?: boolean;
		error?: string;
		sample?: boolean;
		onroute?: (shelter: Shelter) => void;
	}

	let {
		shelter,
		hasLocation = true,
		loading = false,
		error = '',
		sample = false,
		onroute
	}: Props = $props();
</script>

<section class="shelter card" aria-labelledby="shelter-title">
	<h2 id="shelter-title">Rekomendasi Pos Terdekat</h2>
	{#if loading && !shelter}
		<StateMessage kind="loading" title="Mencari pos terdekat…" />
	{:else if !hasLocation}
		<StateMessage title="Lokasi belum diketahui">
			<p>Aktifkan lokasi atau pilih desa untuk melihat pos terdekat.</p>
		</StateMessage>
	{:else if error && !shelter}
		<StateMessage kind="error" title="Daftar pos tidak tersedia">
			<p>{error}</p>
		</StateMessage>
	{:else if !shelter}
		<StateMessage title="Belum ada data pos">
			<p>Tanyakan lokasi pos kepada petugas.</p>
		</StateMessage>
	{:else}
		<div class="row">
			<IconBox icon={Tent} />
			<div>
				<p class="name">{shelter.name}</p>
				<p class="muted">
					{formatDistance(shelter.distanceKm)} (garis lurus)
					{#if shelter.capacity !== undefined}
						· kapasitas {shelter.capacity} jiwa
					{:else if sample}
						· kapasitas [n] jiwa
					{/if}
				</p>
			</div>
		</div>
		{#if error}<p class="muted" role="alert">Menampilkan daftar pos yang tersimpan.</p>{/if}
		<button type="button" class="btn btn-block" onclick={() => onroute?.(shelter)}>
			<Navigation width="20" height="20" aria-hidden="true" />
			Tunjukkan rute
		</button>
	{/if}
</section>

<style>
	.shelter {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.name {
		font-weight: 700;
	}
</style>
