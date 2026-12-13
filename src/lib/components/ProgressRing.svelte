<script lang="ts">
	interface Props {
		/** 0 sampai 1 */
		value: number;
		label: string;
		size?: number;
	}

	let { value, label, size = 72 }: Props = $props();

	const ratio = $derived(Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0);
	const percent = $derived(Math.round(ratio * 100));
	const radius = 42;
	const length = 2 * Math.PI * radius;
</script>

<span
	class="ring"
	style:width="{size}px"
	style:height="{size}px"
	role="progressbar"
	aria-label={label}
	aria-valuemin="0"
	aria-valuemax="100"
	aria-valuenow={percent}
>
	<svg viewBox="0 0 100 100" aria-hidden="true">
		<circle class="track" cx="50" cy="50" r={radius} />
		<circle
			class="value"
			cx="50"
			cy="50"
			r={radius}
			stroke-dasharray={length}
			stroke-dashoffset={length * (1 - ratio)}
		/>
	</svg>
	<span class="percent" aria-hidden="true">{percent}%</span>
</span>

<style>
	.ring {
		position: relative;
		display: inline-flex;
		flex: none;
	}
	svg {
		width: 100%;
		height: 100%;
		transform: rotate(-90deg);
	}
	circle {
		fill: none;
		stroke-width: 10;
	}
	.track {
		stroke: var(--border);
	}
	/* Sengaja bukan warna status. */
	.value {
		stroke: var(--primary);
		stroke-linecap: round;
		transition: stroke-dashoffset 0.3s;
	}
	.percent {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 0.9375rem;
		font-weight: 800;
	}
</style>
