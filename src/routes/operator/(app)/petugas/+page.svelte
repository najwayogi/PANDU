<script lang="ts">
	import { updateAccount } from '#lib/api/client.ts';
	import { ApiError, type AccountPatch, type OfficerAccount } from '#lib/api/types.ts';
	import Pager from '#lib/components/Pager.svelte';
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { dasbor } from '#lib/stores/dasbor.svelte.ts';
	import { ageMinutes, formatDateTime } from '#lib/utils/time.ts';

	const PER_PAGE = 20;
	const stateLabels = { menunggu: 'Menunggu persetujuan', aktif: 'Aktif', nonaktif: 'Nonaktif' };

	let search = $state('');
	let pageNumber = $state(0);
	let areas = $state<Record<string, string>>({});
	let confirming = $state('');
	let message = $state('');
	let error = $state('');
	let busy = $state(false);

	// Akun yang menunggu persetujuan ditampilkan lebih dulu.
	const found = $derived(
		dasbor.accounts
			.filter((item) =>
				`${item.name} ${item.area ?? ''}`.toLowerCase().includes(search.trim().toLowerCase())
			)
			.sort(
				(a, b) =>
					Number(b.state === 'menunggu') - Number(a.state === 'menunggu') ||
					a.name.localeCompare(b.name)
			)
	);
	const pages = $derived(Math.max(1, Math.ceil(found.length / PER_PAGE)));
	const current = $derived(Math.min(pageNumber, pages - 1));
	const rows = $derived(found.slice(current * PER_PAGE, (current + 1) * PER_PAGE));

	function lastSync(account: OfficerAccount): string {
		if (!account.lastSyncAt) return 'Belum pernah sinkron';
		const minutes = Math.floor(ageMinutes(account.lastSyncAt, clock.now));
		return `${formatDateTime(account.lastSyncAt)}, ${minutes} menit lalu`;
	}

	async function change(account: OfficerAccount, patch: AccountPatch, done: string) {
		if (busy) return;
		busy = true;
		message = '';
		error = '';
		confirming = '';
		try {
			await updateAccount(account.userId, patch);
			delete areas[account.userId];
			message = done;
			await dasbor.refresh();
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Gagal menyimpan.';
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>Petugas — PANDU Operator</title>
</svelte:head>

<div class="stack">
	<h2>Petugas</h2>
	{#if message}<p class="card-inner" role="status">{message}</p>{/if}
	{#if error}<p class="card-inner" role="alert"><strong>{error}</strong></p>{/if}

	<label class="field">
		Cari nama atau wilayah
		<input type="search" bind:value={search} maxlength="60" />
	</label>

	<ul class="rows">
		{#each rows as account (account.userId)}
			<li class="card-inner stack">
				<div class="row">
					<span class="grow">
						<strong>{account.name}</strong>
						<span class="chip">{stateLabels[account.state]}</span>
						{#if account.state === 'aktif' && account.online}<span class="chip">Online</span>{/if}<br />
						<span class="muted">Terakhir sinkron: {lastSync(account)}</span>
					</span>
					{#if account.state === 'menunggu'}
						<button
							type="button"
							class="btn"
							disabled={busy}
							onclick={() => change(account, { state: 'aktif' }, `${account.name} disetujui.`)}
						>
							Setujui
						</button>
					{:else if account.state === 'nonaktif'}
						<button
							type="button"
							class="btn btn-secondary"
							disabled={busy}
							onclick={() => change(account, { state: 'aktif' }, `${account.name} diaktifkan.`)}
						>
							Aktifkan
						</button>
					{/if}
					{#if account.state !== 'nonaktif'}
						<button
							type="button"
							class="btn btn-secondary"
							disabled={busy}
							onclick={() =>
								confirming === account.userId
									? change(account, { state: 'nonaktif' }, `${account.name} dinonaktifkan.`)
									: (confirming = account.userId)}
						>
							{confirming === account.userId ? 'Yakin nonaktifkan?' : 'Nonaktifkan'}
						</button>
					{/if}
				</div>
				<form
					class="row"
					onsubmit={(event) => {
						event.preventDefault();
						void change(account, { area: areas[account.userId] ?? '' }, 'Wilayah disimpan.');
					}}
				>
					<input
						class="grow"
						aria-label="Wilayah {account.name}"
						placeholder="Wilayah tugas"
						maxlength="60"
						bind:value={
							() => areas[account.userId] ?? account.area ?? '', (v) => (areas[account.userId] = v)
						}
					/>
					<button
						type="submit"
						class="btn btn-secondary"
						disabled={busy || areas[account.userId] === undefined}
					>
						Simpan wilayah
					</button>
				</form>
			</li>
		{:else}
			<li class="card-inner">Belum ada akun yang cocok.</li>
		{/each}
	</ul>
	<Pager bind:page={pageNumber} {pages} />
</div>
