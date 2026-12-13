<script lang="ts">
	import PetaTitik from '#lib/components/PetaTitik.svelte';
	import { warga } from '#lib/stores/warga.svelte.ts';
	import { onMount } from 'svelte';

	onMount(() => warga.refresh(null));
</script>

<svelte:head>
	<title>Peta operator — PANDU</title>
</svelte:head>

<div class="stack">
	<h2>Peta komando</h2>
	<PetaTitik shelters={warga.shelters ?? []} />
</div>
