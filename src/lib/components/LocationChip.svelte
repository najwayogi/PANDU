<script lang="ts">
	import MapPin from '~icons/lucide/map-pin';

	let { label = '', onclick }: { label?: string; onclick?: () => void } = $props();
</script>

<button
	type="button"
	class="location"
	{onclick}
	aria-label={label ? `Lokasi Anda: ${label}. Ubah lokasi` : 'Pilih lokasi Anda'}
>
	<span class="chip">
		<MapPin width="16" height="16" aria-hidden="true" />
		<span class="label">{label || 'Pilih lokasi'}</span>
	</span>
</button>

<style>
	/* Area sentuh 48 px, chip tetap ringkas. */
	.location {
		display: inline-flex;
		align-items: center;
		min-width: 0;
		min-height: var(--tap);
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
	}
	.chip {
		min-width: 0;
		min-height: 36px;
	}
	.label {
		max-width: 10ch;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
