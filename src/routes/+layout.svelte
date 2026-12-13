<script lang="ts">
	import '@fontsource/plus-jakarta-sans/latin-400.css';
	import '@fontsource/plus-jakarta-sans/latin-600.css';
	import '@fontsource/plus-jakarta-sans/latin-700.css';
	import '@fontsource/plus-jakarta-sans/latin-800.css';
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import Simulation from '#lib/components/Simulation.svelte';
	import OfflineBanner from '#lib/components/OfflineBanner.svelte';
	import { applySettings } from '#lib/stores/settings.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	$effect(applySettings);
</script>

<svelte:head>
	<title>PANDU — Pemetaan Arah & Navigasi Darurat Utama</title>
	<link rel="icon" href={favicon} />
</svelte:head>

<OfflineBanner />
<Simulation />
{@render children()}
