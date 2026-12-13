<script lang="ts">
	import { goto } from '$app/navigation';
	import Carousel from '#lib/components/Carousel.svelte';
	import IconBox from '#lib/components/IconBox.svelte';
	import { markIntroSeen } from '#lib/stores/intro.ts';
	import Map from '~icons/lucide/map';
	import Mountain from '~icons/lucide/mountain';
	import Users from '~icons/lucide/users';

	let carousel: Carousel;
	let index = $state(0);
	const last = 2;

	function finish() {
		markIntroSeen();
		void goto('/beranda', { replace: true });
	}
</script>

<main>
	<div class="top">
		{#if index < last}
			<button type="button" class="btn btn-secondary skip" onclick={finish}>Lewati</button>
		{/if}
	</div>

	{#snippet first()}
		<IconBox icon={Mountain} size="xl" />
		<h1>PANDU</h1>
		<p>
			Pantau status Gunung Semeru, temukan pos pengungsian terdekat, dan menuju lokasi aman, bahkan
			saat sinyal lemah.
		</p>
		<p class="muted">Bukan kanal peringatan resmi PVMBG.</p>
	{/snippet}

	{#snippet second()}
		<IconBox icon={Map} size="xl" />
		<h2>Ikuti jalur peta menuju lokasi aman.</h2>
	{/snippet}

	{#snippet third()}
		<IconBox icon={Users} size="xl" />
		<h2>Tetap tenang, tetap waspada. Ikuti arahan petugas di lapangan.</h2>
	{/snippet}

	<div class="slides">
		<Carousel bind:this={carousel} bind:index label="Pengenalan PANDU" slides={[first, second, third]} />
	</div>

	<button
		type="button"
		class="btn btn-block"
		onclick={() => (index < last ? carousel.goTo(index + 1) : finish())}
	>
		{index < last ? 'Lanjut' : 'Mulai'}
	</button>
</main>

<style>
	main {
		display: flex;
		flex-direction: column;
		gap: var(--gap);
		max-width: var(--column);
		min-height: 100dvh;
		margin: 0 auto;
		padding: 12px 16px calc(20px + env(safe-area-inset-bottom));
	}
	.top {
		display: flex;
		justify-content: flex-end;
		min-height: var(--button-h);
	}
	.skip {
		min-height: var(--tap);
	}
	.slides {
		display: grid;
		flex: 1;
		min-width: 0;
		grid-template-columns: minmax(0, 1fr);
	}
	h1 {
		font-size: 2.25rem;
	}
	h2 {
		font-size: 1.375rem;
	}
</style>
