<!-- Tombol simulasi letusan dan peringatannya, untuk warga, operator, dan petugas. -->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { simulation } from '#lib/stores/simulasi.svelte.ts';
	import { DEMO_POSITION } from '#lib/utils/simulasi.ts';
	import Siren from '~icons/lucide/siren';
	import MapView from './MapView.svelte';

	const roles = {
		warga: 'Segera tinggalkan rumah dan ikuti rute di bawah. Bawa masker, obat, dan dokumen penting.',
		petugas:
			'Arahkan warga di zona III dan II ke posko lewat rute ini, lalu catat jumlah yang sudah dievakuasi.',
		operator:
			'Kirim instruksi ke petugas, tugaskan desa zona III lebih dulu, dan pantau kapasitas posko.'
	};
	const role = $derived(
		page.url.pathname.startsWith('/operator')
			? 'operator'
			: page.url.pathname.startsWith('/petugas')
				? 'petugas'
				: 'warga'
	);
	const hidden = $derived(/^\/(intro|masuk)/.test(page.url.pathname));

	let open = $state(false);
	let dialog = $state<HTMLDialogElement>();

	$effect(() => {
		if (open && dialog && !dialog.open) dialog.showModal();
	});

	function start() {
		void simulation.start();
		open = true;
	}

	function stop() {
		open = false;
		simulation.stop();
	}

	function openMap() {
		open = false;
		void goto('/peta');
	}
</script>

{#if simulation.active}
	<p class="banner" role="status">MODE SIMULASI — bukan kejadian nyata, posisi demo</p>
{/if}

{#if !hidden}
	<button type="button" class="trigger" class:active={simulation.active} onclick={() => (simulation.active ? (open = true) : start())}>
		<Siren width="20" height="20" aria-hidden="true" />
		{simulation.active ? 'Lihat rute aman' : 'Simulasi letusan'}
	</button>
{/if}

{#if open && simulation.active}
	<dialog bind:this={dialog} aria-labelledby="sim-judul" onclose={() => (open = false)}>
		<header>
			<Siren width="32" height="32" aria-hidden="true" />
			<div>
				<p>SIMULASI · Level IV Awas</p>
				<h2 id="sim-judul">Gunung Semeru meletus</h2>
			</div>
		</header>
		<div class="body">
			<p>{roles[role]}</p>
			<div class="map">
				<MapView
					position={DEMO_POSITION}
					shelters={simulation.shelters}
					target={simulation.target}
					route={simulation.route?.path}
					cooperative
				/>
			</div>
			<p role="status">
				{#if simulation.loading}
					Menghitung rute teraman…
				{:else if simulation.route && simulation.target}
					Rute disarankan ke <strong>{simulation.target.name}</strong>: {simulation.route.km} km,
					sekitar {simulation.route.minutes} menit.
					{#if simulation.route.krb}Sebagian melewati zona KRB {simulation.route.krb}.{/if}
				{:else if simulation.target}
					Posko terdekat: <strong>{simulation.target.name}</strong>. Rute jalan tidak tersedia;
					garis di peta hanya arah lurus.
				{:else}
					Belum ada posko yang bisa disarankan.
				{/if}
			</p>
			{#if role !== 'warga'}
				<p class="muted">Data yang Anda isi selama simulasi tetap masuk ke data asli.</p>
			{/if}
			<div class="actions">
				<button type="button" class="btn btn-secondary" onclick={stop}>Akhiri simulasi</button>
				{#if role === 'warga'}
					<button type="button" class="btn" onclick={openMap}>Buka peta</button>
				{:else}
					<button type="button" class="btn" onclick={() => (open = false)}>Tutup</button>
				{/if}
			</div>
		</div>
	</dialog>
{/if}

<style>
	.banner {
		padding: 6px 12px;
		background: #b3261e;
		color: #ffffff;
		font-size: 0.875rem;
		font-weight: 800;
		text-align: center;
	}
	.trigger {
		position: fixed;
		right: 12px;
		bottom: calc(var(--nav-h) + var(--nav-margin) * 2 + env(safe-area-inset-bottom));
		z-index: 25;
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: var(--tap);
		padding: 0 16px;
		border: 2px solid #b3261e;
		border-radius: var(--radius-pill);
		background: var(--bg);
		color: var(--text);
		box-shadow: 0 4px 14px rgba(11, 18, 32, 0.3);
		font-weight: 800;
		cursor: pointer;
	}
	.trigger.active {
		background: #b3261e;
		color: #ffffff;
	}
	dialog {
		width: min(440px, calc(100vw - 24px));
		max-height: calc(100dvh - 24px);
		margin: auto;
		padding: 0;
		overflow-y: auto;
		border: 3px solid #b3261e;
		border-radius: var(--radius-inner);
		background: var(--bg);
		color: var(--text);
	}
	dialog::backdrop {
		background: rgba(11, 18, 32, 0.65);
	}
	header {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 16px;
		background: #b3261e;
		color: #ffffff;
	}
	header h2,
	header p {
		color: inherit;
		font-weight: 800;
	}
	.body {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 14px 16px;
	}
	.map {
		height: min(320px, 40dvh);
	}
	.map :global(.map) {
		min-height: 0;
	}
	.actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
</style>
