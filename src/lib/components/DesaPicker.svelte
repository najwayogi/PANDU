<script lang="ts">
	import { desaList } from '#lib/data/desa.ts';
	import { location } from '#lib/stores/location.svelte.ts';
	import MapPin from '~icons/lucide/map-pin';
	import Navigation from '~icons/lucide/navigation';

	const districts = [...new Set(desaList.map((desa) => desa.district))];

	let dialog: HTMLDialogElement;

	$effect(() => {
		if (location.pickerOpen && !dialog.open) dialog.showModal();
		else if (!location.pickerOpen && dialog.open) dialog.close();
	});

	function close() {
		location.pickerOpen = false;
	}

	function choose(id: string) {
		location.chooseDesa(id);
		close();
	}
</script>

<dialog bind:this={dialog} onclose={close} aria-labelledby="picker-title">
	<h2 id="picker-title">Pilih lokasi</h2>
	<p class="muted">Pilihan disimpan di perangkat ini saja.</p>
	<button
		type="button"
		class="btn btn-block"
		onclick={() => {
			location.useGps();
			close();
		}}
	>
		<Navigation width="20" height="20" aria-hidden="true" />
		Pakai GPS
	</button>
	{#each districts as district (district)}
		<h3>Kecamatan {district}</h3>
		<ul>
			{#each desaList.filter((desa) => desa.district === district) as desa (desa.id)}
				<li>
					<button
						type="button"
						class="item"
						aria-pressed={location.mode === 'manual' && location.desaId === desa.id}
						onclick={() => choose(desa.id)}
					>
						<MapPin width="18" height="18" aria-hidden="true" />
						{desa.name}
					</button>
				</li>
			{/each}
		</ul>
	{/each}
	<button type="button" class="btn btn-secondary btn-block" onclick={close}>Tutup</button>
</dialog>

<style>
	dialog {
		width: min(var(--column), calc(100% - 24px));
		max-height: 85dvh;
		padding: var(--card-pad);
		border: 1px solid var(--border);
		border-radius: var(--radius-card);
		background: var(--bg);
		color: var(--text);
	}
	dialog[open] {
		display: flex;
		flex-direction: column;
		gap: 10px;
		overflow-y: auto;
	}
	dialog::backdrop {
		background: rgb(11 18 32 / 0.55);
	}
	dialog > * {
		flex: none;
	}
	ul {
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.item {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		min-height: var(--tap);
		padding: 8px 14px;
		border: 1px solid var(--border);
		border-radius: var(--radius-inner);
		background: var(--bg);
		text-align: left;
		cursor: pointer;
	}
	.item[aria-pressed='true'] {
		border: 2px solid var(--primary);
		background: var(--primary-tint);
		font-weight: 700;
	}
</style>
