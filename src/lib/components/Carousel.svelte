<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		slides: Snippet[];
		label: string;
		index?: number;
	}

	let { slides, label, index = $bindable(0) }: Props = $props();

	let track: HTMLDivElement;

	export function goTo(target: number) {
		const next = Math.min(slides.length - 1, Math.max(0, target));
		const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
		track.scrollTo({ left: next * track.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
		index = next;
	}

	function onscroll() {
		if (track.clientWidth) index = Math.round(track.scrollLeft / track.clientWidth);
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		event.preventDefault();
		goTo(index + (event.key === 'ArrowRight' ? 1 : -1));
	}
</script>

<section class="carousel" aria-roledescription="carousel" aria-label={label}>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<div class="track" bind:this={track} {onscroll} {onkeydown} tabindex="0" role="group" aria-live="polite">
		{#each slides as slide, i (i)}
			<div
				class="slide"
				role="group"
				aria-roledescription="slide"
				aria-label="{i + 1} dari {slides.length}"
				inert={i !== index}
			>
				{@render slide()}
			</div>
		{/each}
	</div>
	<div class="dots">
		{#each slides as _, i (i)}
			<button
				type="button"
				aria-label="Buka slide {i + 1}"
				aria-current={i === index ? 'step' : undefined}
				onclick={() => goTo(i)}
			>
				<span></span>
			</button>
		{/each}
	</div>
</section>

<style>
	.carousel {
		display: flex;
		flex-direction: column;
		min-height: 0;
		min-width: 0;
	}
	.track {
		display: flex;
		flex: 1;
		overflow-x: auto;
		overscroll-behavior-x: contain;
		scroll-snap-type: x mandatory;
		scrollbar-width: none;
	}
	.slide {
		display: flex;
		flex: 0 0 100%;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 16px;
		padding: var(--card-pad);
		text-align: center;
		scroll-snap-align: start;
		scroll-snap-stop: always;
	}
	.dots {
		display: flex;
		justify-content: center;
	}
	button {
		display: flex;
		align-items: center;
		justify-content: center;
		width: var(--tap);
		height: var(--tap);
		border: 0;
		background: none;
		cursor: pointer;
	}
	span {
		width: 10px;
		height: 10px;
		border-radius: var(--radius-pill);
		background: var(--border);
	}
	button[aria-current] span {
		width: 26px;
		background: var(--primary);
	}
</style>
