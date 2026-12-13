<script lang="ts">
	import AttributionFooter from '#lib/components/AttributionFooter.svelte';
	import OfflineMapPanel from '#lib/components/OfflineMapPanel.svelte';
	import { desaList } from '#lib/data/desa.ts';
	import { location } from '#lib/stores/location.svelte.ts';
	import { settings } from '#lib/stores/settings.svelte.ts';
	import { warga } from '#lib/stores/warga.svelte.ts';

	const themes = [
		{ value: 'light', label: 'Terang' },
		{ value: 'dark', label: 'Gelap' },
		{ value: 'auto', label: 'Otomatis' }
	] as const;
	const sizes = [
		{ value: 'normal', label: 'Normal' },
		{ value: 'large', label: 'Besar' },
		{ value: 'xlarge', label: 'Sangat besar' }
	] as const;
</script>

<svelte:head>
	<title>Pengaturan — PANDU</title>
</svelte:head>

<div class="stack">
	<h2>Pengaturan</h2>

	<section class="card group">
		<label for="language">Bahasa</label>
		<select id="language" bind:value={settings.language}>
			<option value="id">Bahasa Indonesia</option>
		</select>
	</section>

	<fieldset class="card">
		<legend class="sr-only">Ukuran teks</legend>
		<p class="title" aria-hidden="true">Ukuran teks</p>
		<div class="options">
			{#each sizes as size (size.value)}
				<label class="option">
					<input type="radio" name="size" value={size.value} bind:group={settings.textSize} />
					<span>{size.label}</span>
				</label>
			{/each}
		</div>
	</fieldset>

	<fieldset class="card">
		<legend class="sr-only">Tema</legend>
		<p class="title" aria-hidden="true">Tema</p>
		<div class="options">
			{#each themes as theme (theme.value)}
				<label class="option">
					<input type="radio" name="theme" value={theme.value} bind:group={settings.theme} />
					<span>{theme.label}</span>
				</label>
			{/each}
		</div>
		<p class="muted">Otomatis mengikuti pengaturan perangkat.</p>
	</fieldset>

	<section class="card">
		<label class="toggle">
			<span>Kontras tinggi</span>
			<input type="checkbox" role="switch" bind:checked={settings.contrast} />
		</label>
	</section>

	<section class="card group">
		<label for="desa">Desa (pilih manual)</label>
		<select
			id="desa"
			value={location.mode === 'manual' ? location.desaId : ''}
			onchange={(event) => {
				const id = event.currentTarget.value;
				if (id) location.chooseDesa(id);
				else location.useGps();
			}}
		>
			<option value="">Pakai GPS</option>
			{#each desaList as desa (desa.id)}
				<option value={desa.id}>{desa.name} — {desa.district}</option>
			{/each}
		</select>
		<p class="muted">Pilihan disimpan di perangkat ini saja.</p>
	</section>

	<OfflineMapPanel />

	<a class="btn btn-secondary btn-block" href="/intro">Lihat pengenalan lagi</a>

	<AttributionFooter updatedAt={warga.status?.updatedAt ?? null} />
</div>

<style>
	.group {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.group label,
	.title {
		font-weight: 800;
	}
	fieldset {
		display: flex;
		flex-direction: column;
		gap: 10px;
		min-width: 0;
		margin: 0;
	}
	.options {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.option {
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: center;
		gap: 8px;
		min-height: var(--tap);
		padding: 0 14px;
		border: 1px solid var(--border);
		border-radius: var(--radius-pill);
		white-space: nowrap;
		cursor: pointer;
	}
	.option:has(input:checked) {
		border: 2px solid var(--primary);
		background: var(--primary-tint);
		font-weight: 700;
	}
	input[type='radio'],
	input[type='checkbox'] {
		width: 22px;
		height: 22px;
		margin: 0;
		accent-color: var(--primary);
	}
	.toggle {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: var(--tap);
		font-weight: 800;
		cursor: pointer;
	}
</style>
