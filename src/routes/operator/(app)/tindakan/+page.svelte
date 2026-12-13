<script lang="ts">
	import { createInstruction, setLocationStatus, verifyPoint } from '#lib/api/client.ts';
	import { config } from '#lib/api/config.ts';
	import { ApiError, type LocationState, type MapPoint } from '#lib/api/types.ts';
	import { pointTitle, sourceLabels } from '#lib/components/point-meta.ts';
	import { clock } from '#lib/stores/clock.svelte.ts';
	import { dasbor } from '#lib/stores/dasbor.svelte.ts';
	import { titik } from '#lib/stores/titik.svelte.ts';
	import {
		fullPosts,
		groupReports,
		locationStateLabels,
		staleLocations,
		type ReportGroup
	} from '#lib/utils/dasbor.ts';
	import { ageMinutes, formatDateTime } from '#lib/utils/time.ts';

	/** Batas entri per bagian agar halaman tetap ringan. */
	const LIMIT = 10;
	const ASSIGNMENT_REMINDER = 'Mohon terima penugasan terbaru di menu Tugas.';
	const INSTRUCTION_REMINDER = 'Mohon konfirmasi instruksi operator.';
	/** Pengingat sendiri tidak dihitung, agar tidak beranak pinak. */
	const REMINDERS = [ASSIGNMENT_REMINDER, INSTRUCTION_REMINDER];

	let message = $state('');
	let error = $state('');
	let busy = $state(false);
	let chosen = $state<Record<string, LocationState>>({});

	const groups = $derived(groupReports(titik.points, config.duplicateRadiusM));
	const byId = $derived(new Map(titik.points.map((point) => [point.id, point])));
	const help = $derived(dasbor.statuses.filter((item) => item.status === 'butuh_bantuan'));
	const conflicts = $derived(dasbor.statuses.filter((item) => item.conflict));
	const stale = $derived(
		dasbor.settings
			? staleLocations(
					dasbor.fieldData(titik.points),
					dasbor.settings.staleMinutes,
					clock.now
				)
			: []
	);
	const full = $derived(fullPosts(titik.points));
	const unacked = $derived([
		...dasbor.assignments
			.filter((item) => item.state !== 'diterima')
			.map((item) => ({
				key: item.id,
				userIds: [item.userId],
				text: `Penugasan ${item.locationIds.map(placeName).join(', ')} belum diterima ${dasbor.name(item.userId)}`,
				sentAt: item.sentAt,
				reminder: ASSIGNMENT_REMINDER
			})),
		...dasbor.instructions
			.filter((item) => item.state !== 'diterima' && !REMINDERS.includes(item.text))
			.map((item) => ({
				key: item.id,
				userIds: item.toUserIds,
				text: `Instruksi "${item.text.slice(0, 60)}" belum diterima ${item.toUserIds.map((id) => dasbor.name(id)).join(', ')}`,
				sentAt: item.sentAt,
				reminder: INSTRUCTION_REMINDER
			}))
	]);
	const total = $derived(
		groups.length + help.length + conflicts.length + stale.length + full.length + unacked.length
	);

	function placeName(id: string): string {
		return byId.get(id)?.name ?? id;
	}

	const minutes = (iso: string) => Math.floor(ageMinutes(iso, clock.now));

	async function run(action: () => Promise<unknown>, done: string) {
		if (busy) return;
		busy = true;
		message = '';
		error = '';
		try {
			await action();
			message = done;
		} catch (cause) {
			error = cause instanceof ApiError ? cause.message : 'Gagal menyimpan.';
		} finally {
			await Promise.all([dasbor.refresh(), titik.sync()]);
			busy = false;
		}
	}

	const setStatus = (locationId: string, status: LocationState) =>
		run(
			() => setLocationStatus(locationId, status, new Date().toISOString()),
			`Status ${placeName(locationId)}: ${locationStateLabels[status]}.`
		);

	function mergeGroup({ lead, members }: ReportGroup) {
		return run(async () => {
			for (const member of members) {
				if (member.id === lead.id) continue;
				await verifyPoint(member.id, 'merge', {
					ifVersion: member.version,
					mergeIntoId: lead.id
				});
			}
		}, 'Laporan digabung menjadi satu entri.');
	}

	const occupancy = (post: MapPoint) => `${post.occupancy ?? 0} dari ${post.capacity}`;
</script>

<svelte:head>
	<title>Perlu tindakan — PANDU Operator</title>
</svelte:head>

<div class="stack">
	<h2>Perlu tindakan ({total})</h2>
	{#if message}<p class="card-inner" role="status">{message}</p>{/if}
	{#if error}<p class="card-inner" role="alert"><strong>{error}</strong></p>{/if}
	{#if titik.error}<p class="card-inner" role="alert">{titik.error} Menampilkan data tersimpan.</p>{/if}
	{#if !dasbor.loaded}
		<p class="card-inner" role="status">Memuat data…</p>
	{:else if !total}
		<p class="card-inner">Tidak ada yang perlu ditindaklanjuti saat ini.</p>
	{/if}

	{#if groups.length}
		<section class="card" aria-labelledby="t-verify">
			<h3 id="t-verify">Menunggu verifikasi ({groups.length})</h3>
			<ul class="rows">
				{#each groups.slice(0, LIMIT) as group (group.lead.id)}
					<li class="card-inner row">
						<span class="grow">
							<strong>{pointTitle(group.lead)}</strong><br />
							<span class="muted">
								{sourceLabels[group.lead.source]} · {minutes(group.lead.createdAt)} menit lalu
								{#if group.count > 1}
									· dilaporkan {group.count} kali{group.members.length > 1 ? ` dalam ${group.spanMinutes} menit` : ''}
								{/if}
							</span>
						</span>
						<a class="btn" href="/operator/verifikasi?id={group.lead.id}">Tinjau</a>
						{#if group.members.length > 1}
							<button
								type="button"
								class="btn btn-secondary"
								disabled={busy}
								onclick={() => mergeGroup(group)}
							>
								Gabungkan
							</button>
						{/if}
					</li>
				{/each}
			</ul>
			{#if groups.length > LIMIT}
				<p class="muted"><a href="/operator/verifikasi">Lihat semua antrean</a></p>
			{/if}
		</section>
	{/if}

	{#if help.length}
		<section class="card" aria-labelledby="t-help">
			<h3 id="t-help">Lokasi butuh bantuan ({help.length})</h3>
			<ul class="rows">
				{#each help.slice(0, LIMIT) as item (item.locationId)}
					<li class="card-inner row">
						<span class="grow">
							<strong>{placeName(item.locationId)}</strong><br />
							<span class="muted">{item.updatedBy} · {formatDateTime(item.updatedAt)}</span>
						</span>
						<a class="btn" href="/operator/penugasan?lokasi={item.locationId}">Tugaskan petugas</a>
						<button
							type="button"
							class="btn btn-secondary"
							disabled={busy}
							onclick={() => setStatus(item.locationId, 'sedang_dievakuasi')}
						>
							Sudah ditangani
						</button>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if conflicts.length}
		<section class="card" aria-labelledby="t-conflict">
			<h3 id="t-conflict">Konflik data ({conflicts.length})</h3>
			<ul class="rows">
				{#each conflicts.slice(0, LIMIT) as item (item.locationId)}
					<li class="card-inner row">
						<span class="grow">
							<strong>{placeName(item.locationId)}</strong><br />
							<span class="muted">
								Dua status berbeda dalam waktu singkat. Terakhir:
								{locationStateLabels[item.status]} oleh {item.updatedBy},
								{formatDateTime(item.updatedAt)}
							</span>
						</span>
						<select
							aria-label="Status yang benar untuk {placeName(item.locationId)}"
							bind:value={() => chosen[item.locationId] ?? item.status, (v) => (chosen[item.locationId] = v)}
						>
							{#each Object.entries(locationStateLabels) as [value, label] (value)}
								<option {value}>{label}</option>
							{/each}
						</select>
						<button
							type="button"
							class="btn"
							disabled={busy}
							onclick={() => setStatus(item.locationId, chosen[item.locationId] ?? item.status)}
						>
							Tetapkan
						</button>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if stale.length}
		<section class="card" aria-labelledby="t-stale">
			<h3 id="t-stale">Tanpa pembaruan &gt; {dasbor.settings?.staleMinutes} menit ({stale.length})</h3>
			<ul class="rows">
				{#each stale.slice(0, LIMIT) as item (item.point.id)}
					<li class="card-inner row">
						<span class="grow">
							<strong>{item.point.name}</strong><br />
							<span class="muted">Pembaruan terakhir {item.minutes} menit lalu</span>
						</span>
						<a class="btn" href="/operator/penugasan?lokasi={item.point.id}">Tugaskan petugas</a>
						<a class="btn btn-secondary" href="/operator/instruksi">Kirim instruksi</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if full.length}
		<section class="card" aria-labelledby="t-full">
			<h3 id="t-full">Posko hampir penuh ({full.length})</h3>
			<ul class="rows">
				{#each full.slice(0, LIMIT) as post (post.id)}
					<li class="card-inner row">
						<span class="grow">
							<strong>{post.name}</strong><br />
							<span class="muted">Terisi {occupancy(post)}</span>
						</span>
						<a class="btn btn-secondary" href="/operator/lokasi?id={post.id}">Perbarui data</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if unacked.length}
		<section class="card" aria-labelledby="t-unacked">
			<h3 id="t-unacked">Belum diterima petugas ({unacked.length})</h3>
			<ul class="rows">
				{#each unacked.slice(0, LIMIT) as item (item.key)}
					<li class="card-inner row">
						<span class="grow">
							{item.text}<br />
							<span class="muted">Dikirim {minutes(item.sentAt)} menit lalu</span>
						</span>
						<button
							type="button"
							class="btn btn-secondary"
							disabled={busy}
							onclick={() =>
								run(() => createInstruction(item.userIds, item.reminder), 'Pengingat dikirim.')}
						>
							Ingatkan
						</button>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>
