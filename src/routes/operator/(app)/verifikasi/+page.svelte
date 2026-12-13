<script lang="ts">
	import { page } from '$app/state';
	import { verifyPoint } from '#lib/api/client.ts';
	import { config } from '#lib/api/config.ts';
	import { ApiError, type MapPoint } from '#lib/api/types.ts';
	import SmsInput from '#lib/components/operator/SmsInput.svelte';
	import Pager from '#lib/components/Pager.svelte';
	import { pointTitle, sourceLabels, typeIcons } from '#lib/components/point-meta.ts';
	import TinjauTitik from '#lib/components/TinjauTitik.svelte';
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import { groupReports, type ReportGroup } from '#lib/utils/dasbor.ts';
	import { ageMinutes } from '#lib/utils/time.ts';

	const PER_PAGE = 20;

	let search = $state('');
	let pageNumber = $state(0);
	let selected = $state.raw<MapPoint | null>(null);
	let message = $state('');

	// Yang paling lama menunggu ditangani lebih dulu; laporan berdekatan jadi satu entri.
	const groups = $derived(groupReports(titik.points, config.duplicateRadiusM));
	const found = $derived(
		groups.filter((group) =>
			pointTitle(group.lead).toLowerCase().includes(search.trim().toLowerCase())
		)
	);
	const selectedGroup = $derived(groups.find((group) => group.lead.id === selected?.id));
	const pages = $derived(Math.max(1, Math.ceil(found.length / PER_PAGE)));
	const current = $derived(Math.min(pageNumber, pages - 1));
	const rows = $derived(found.slice(current * PER_PAGE, (current + 1) * PER_PAGE));

	function open(point: MapPoint) {
		message = '';
		selected = point;
	}

	function close(text = '') {
		selected = null;
		message = text;
	}

	// Tautan dari "Perlu tindakan" membuka entrinya langsung.
	let linked = '';
	$effect(() => {
		const id = page.url.searchParams.get('id');
		if (!id || id === linked) return;
		const point = groups.flatMap((group) => group.members).find((item) => item.id === id);
		if (!point) return;
		linked = id;
		open(point);
	});

	let merging = $state(false);

	async function mergeGroup({ lead, members }: ReportGroup) {
		if (merging) return;
		merging = true;
		let text = 'Laporan digabung menjadi satu entri.';
		try {
			for (const member of members) {
				if (member.id === lead.id) continue;
				await verifyPoint(member.id, 'merge', { ifVersion: member.version, mergeIntoId: lead.id });
			}
		} catch (cause) {
			text = cause instanceof ApiError ? cause.message : 'Gagal menggabungkan.';
		}
		await titik.sync();
		merging = false;
		close(text);
	}
</script>

<svelte:head>
	<title>Verifikasi — PANDU Operator</title>
</svelte:head>

<div class="stack">
	<h2>Perlu diverifikasi ({groups.length})</h2>
	<SmsInput />
	{#if message}<p class="card-inner" role="status">{message}</p>{/if}
	{#if titik.error}<p class="card-inner" role="alert">{titik.error} Menampilkan data tersimpan.</p>{/if}

	<div class="layout" class:open={!!selected}>
		<section class="stack" aria-label="Antrean verifikasi">
			<label class="search">
				Cari
				<input type="search" bind:value={search} maxlength="60" />
			</label>
			<ul>
				{#each rows as group (group.lead.id)}
					{@const point = group.lead}
					{@const Icon = typeIcons[point.type]}
					<li>
						<button
							type="button"
							aria-pressed={selected?.id === point.id}
							onclick={() => open(point)}
						>
							<Icon width="20" height="20" aria-hidden="true" />
							<span class="grow">{pointTitle(point)}</span>
							{#if group.count > 1}
								<span class="chip">
									dilaporkan {group.count} kali{group.members.length > 1 ? ` dalam ${group.spanMinutes} menit` : ''}
								</span>
							{/if}
							<span class="chip">{sourceLabels[point.source]}</span>
							<span class="muted">{Math.floor(ageMinutes(point.createdAt, clock.now))} menit lalu</span>
						</button>
					</li>
				{:else}
					<li class="card-inner">Tidak ada yang menunggu verifikasi.</li>
				{/each}
			</ul>
			<Pager bind:page={pageNumber} {pages} />
		</section>

		{#if selected}
			<div class="drawer stack">
				{#if selectedGroup && selectedGroup.members.length > 1}
					<button
						type="button"
						class="btn btn-secondary"
						disabled={merging}
						onclick={() => mergeGroup(selectedGroup)}
					>
						Gabungkan {selectedGroup.members.length} laporan berdekatan
					</button>
				{/if}
				{#key selected}
					<TinjauTitik point={selected} onclose={close} />
				{/key}
			</div>
		{/if}
	</div>
</div>

<style>
	.layout {
		display: flex;
		flex-direction: column;
		gap: var(--gap);
	}
	.drawer {
		order: -1;
	}
	ul {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li button {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		width: 100%;
		min-height: var(--button-h);
		padding: 8px 14px;
		border: 1px solid var(--border);
		border-radius: var(--radius-inner);
		background: var(--bg);
		text-align: left;
		cursor: pointer;
	}
	li button[aria-pressed='true'] {
		border: 2px solid var(--text);
	}
	.grow {
		flex: 1;
		min-width: 160px;
	}
	.search {
		font-weight: 700;
	}
	.search input {
		display: block;
		width: 100%;
	}
	@media (min-width: 1024px) {
		.layout.open {
			display: grid;
			grid-template-columns: minmax(0, 1fr) 380px;
			align-items: start;
		}
		.drawer {
			order: 0;
		}
	}
</style>
