<script lang="ts">
	import ClipboardCheck from '~icons/lucide/clipboard-check';
	import MapPin from '~icons/lucide/map-pin';
	import MessageCircle from '~icons/lucide/message-circle';
	import Users from '~icons/lucide/users';

	const tools = [
		{ href: '/petugas/sop', label: 'SOP', note: 'Checklist langkah lapangan.', icon: ClipboardCheck },
		{
			href: '/petugas/pesan',
			label: 'Pesan WA',
			note: 'Templat pesan untuk warga.',
			icon: MessageCircle
		},
		{
			href: '/petugas/evakuasi',
			label: 'Data desa dan pos',
			note: 'Tambah desa, perkiraan warga, dan pos pengungsian.',
			icon: Users
		},
		{ href: '/petugas/lokasi', label: 'Fasilitas', note: 'Status fasilitas umum.', icon: MapPin }
	];
</script>

<svelte:head>
	<title>Alat — PANDU</title>
</svelte:head>

<div class="stack">
	<h2>Alat</h2>
	<ul class="rows">
		{#each tools as tool (tool.href)}
			<li>
				<a class="card row" href={tool.href}>
					<tool.icon width="24" height="24" aria-hidden="true" />
					<span class="grow"><strong>{tool.label}</strong><br /><span class="muted">{tool.note}</span></span>
				</a>
			</li>
		{/each}
	</ul>
</div>

<style>
	a {
		justify-content: flex-start;
		color: inherit;
		text-decoration: none;
	}
</style>
