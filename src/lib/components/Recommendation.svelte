<!-- Rekomendasi resmi, satu poin per layar. Tombol ada di atas agar tidak bergeser saat diganti. -->
<script lang="ts">
	import { splitSteps } from '#lib/utils/rekomendasi.ts';
	import ChevronLeft from '~icons/lucide/chevron-left';
	import ChevronRight from '~icons/lucide/chevron-right';

	let { text, title }: { text: string; title: string } = $props();

	const parsed = $derived(splitSteps(text));
	let index = $state(0);
	const current = $derived(Math.min(index, parsed.steps.length - 1));

	// Rekomendasi baru dibaca dari poin pertama.
	$effect(() => {
		void text;
		index = 0;
	});
</script>

<div class="recommendation">
	<header>
		<strong>{title}</strong>
		{#if parsed.steps.length > 1}
			<div class="pager">
				<button
					type="button"
					aria-label="Poin sebelumnya"
					disabled={current === 0}
					onclick={() => (index = current - 1)}
				>
					<ChevronLeft width="20" height="20" aria-hidden="true" />
				</button>
				<span>{current + 1} / {parsed.steps.length}</span>
				<button
					type="button"
					aria-label="Poin berikutnya"
					disabled={current === parsed.steps.length - 1}
					onclick={() => (index = current + 1)}
				>
					<ChevronRight width="20" height="20" aria-hidden="true" />
				</button>
			</div>
		{/if}
	</header>
	{#if parsed.lead}<p class="lead">{parsed.lead}</p>{/if}
	<p aria-live="polite">{parsed.steps[current]}</p>
</div>

<style>
	.recommendation {
		display: flex;
		flex-direction: column;
		gap: 6px;
		width: 100%;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.pager {
		display: flex;
		align-items: center;
		gap: 8px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	button {
		display: grid;
		place-items: center;
		width: var(--tap);
		height: var(--tap);
		border: 1px solid var(--border);
		border-radius: 50%;
		background: var(--bg);
		color: var(--text);
		cursor: pointer;
	}
	button:disabled {
		opacity: 0.35;
		cursor: default;
	}
	p {
		font-size: 0.9375rem;
		line-height: 1.5;
	}
	.lead {
		font-weight: 700;
	}
</style>
