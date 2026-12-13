<script lang="ts">
	import IconBox from '#lib/components/IconBox.svelte';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import SyncChip from '#lib/components/SyncChip.svelte';
	import type { FacilityStatus } from '#lib/api/types.ts';
	import { facilityStatusLabels, facilityTypes } from '#lib/data/fasilitas.ts';
	import { petugas } from '#lib/stores/petugas.svelte.ts';
	import { formatDateTime } from '#lib/utils/time.ts';

	const statuses = Object.entries(facilityStatusLabels) as [FacilityStatus, string][];

	function change(id: string, value: string) {
		const match = statuses.find(([status]) => status === value);
		if (match) petugas.setFacility(id, match[0]);
	}
</script>

<svelte:head>
	<title>Lokasi — PANDU</title>
</svelte:head>

<div class="stack">
	<div>
		<h2>Lokasi penting</h2>
		<p class="muted">Faskes, sekolah, dan tempat berkumpul.</p>
	</div>

	{#if petugas.facilities.length}
		<ul>
			{#each petugas.facilities as facility (facility.id)}
				{@const type = facilityTypes[facility.type]}
				<li class="card" class:help={facility.status === 'butuh-bantuan'}>
					<div class="head">
						<IconBox icon={type.icon} />
						<div>
							<h3>{facility.name}</h3>
							<p class="muted">{type.label}</p>
						</div>
					</div>
					<label for="status-{facility.id}">Status</label>
					<select
						id="status-{facility.id}"
						value={facility.status}
						onchange={(event) => change(facility.id, event.currentTarget.value)}
					>
						{#each statuses as [value, label] (value)}
							<option {value}>{label}</option>
						{/each}
					</select>
					{#if facility.updatedAt}
						<div class="last">
							<p class="muted">{facility.updatedBy}, {formatDateTime(facility.updatedAt)}</p>
							<SyncChip status={facility.syncStatus ?? 'synced'} />
						</div>
					{:else}
						<p class="muted">Belum pernah diperbarui.</p>
					{/if}
				</li>
			{/each}
		</ul>
	{:else if petugas.loading}
		<StateMessage kind="loading" title="Memuat daftar lokasi…" />
	{:else}
		<StateMessage kind={petugas.error ? 'error' : 'empty'} title="Daftar lokasi belum tersedia">
			{petugas.error || 'Belum ada lokasi yang terdata.'}
		</StateMessage>
	{/if}
</div>

<style>
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
		align-items: start;
		gap: var(--gap);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		flex-direction: column;
		gap: 8px;
		min-width: 0;
	}
	.help {
		border: 3px solid var(--text);
	}
	.head {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	label {
		font-weight: 700;
		font-size: 0.875rem;
	}
	select {
		width: 100%;
	}
	.last {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
</style>
