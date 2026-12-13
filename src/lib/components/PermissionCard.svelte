<script lang="ts">
	import MapPin from '~icons/lucide/map-pin';
	import IconBox from './IconBox.svelte';

	interface Props {
		onenable: () => void;
		onmanual: () => void;
		busy?: boolean;
		/** Penjelasan kegagalan GPS, bila ada. */
		message?: string;
	}

	let { onenable, onmanual, busy = false, message = '' }: Props = $props();
</script>

<section class="permission card" aria-labelledby="permission-title">
	<header>
		<IconBox icon={MapPin} />
		<h2 id="permission-title">Izin lokasi diperlukan</h2>
	</header>
	<p class="muted">
		Lokasi Anda dipakai untuk mencari pos terdekat. Untuk menggambar rute jalan, posisi
		perkiraan (±100 m) dikirim ke server dan tidak disimpan.
	</p>
	{#if message}<p role="alert">{message}</p>{/if}
	<button type="button" class="btn btn-block" onclick={onenable} disabled={busy}>
		{busy ? 'Mencari lokasi…' : 'Aktifkan lokasi'}
	</button>
	<button type="button" class="btn btn-secondary btn-block" onclick={onmanual}>
		Pilih desa manual
	</button>
</section>

<style>
	.permission {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	header {
		display: flex;
		align-items: center;
		gap: 12px;
	}
</style>
