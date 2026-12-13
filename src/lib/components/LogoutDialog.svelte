<!-- Konfirmasi keluar: kartu mengambang merah. <dialog> mengurus fokus dan tombol Escape. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import LogOut from '~icons/lucide/log-out';

	let {
		open = $bindable(false),
		onconfirm,
		children
	}: { open?: boolean; onconfirm: () => void; children: Snippet } = $props();

	let dialog: HTMLDialogElement;

	$effect(() => {
		if (open && !dialog.open) dialog.showModal();
		else if (!open && dialog.open) dialog.close();
	});
</script>

<dialog bind:this={dialog} aria-labelledby="keluar-judul" onclose={() => (open = false)}>
	<h2 id="keluar-judul">
		<LogOut width="24" height="24" aria-hidden="true" />
		Keluar?
	</h2>
	<p>{@render children()}</p>
	<div class="actions">
		<button type="button" class="batal" onclick={() => (open = false)}>Batal</button>
		<button type="button" class="ya" onclick={onconfirm}>Ya, keluar</button>
	</div>
</dialog>

<style>
	dialog {
		width: min(360px, calc(100vw - 32px));
		margin: auto;
		padding: 20px;
		border: none;
		border-radius: var(--radius-inner);
		background: #b3261e;
		color: #ffffff;
		box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45);
	}
	dialog::backdrop {
		background: rgba(11, 18, 32, 0.6);
	}
	h2 {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-bottom: 8px;
		color: inherit;
	}
	.actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
		margin-top: 16px;
	}
	button {
		min-height: var(--button-h);
		border: 2px solid #ffffff;
		border-radius: var(--radius-pill);
		font-weight: 800;
		cursor: pointer;
	}
	.batal {
		background: transparent;
		color: #ffffff;
	}
	.ya {
		background: #ffffff;
		color: #b3261e;
	}
</style>
