<script lang="ts">
	import { network } from '#lib/stores/online.svelte.ts';
	import WifiOff from '~icons/lucide/wifi-off';
</script>

<!-- Wadah selalu ada agar pembaca layar mengumumkan perubahan. -->
<div role="status">
	{#if !network.online}
		<p class="banner">
			<WifiOff width="18" height="18" aria-hidden="true" />
			Anda sedang offline. Data mungkin tidak terbaru.
		</p>
	{/if}
</div>

<style>
	.banner {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		padding: 8px 16px;
		background: var(--text);
		color: var(--bg);
		font-size: 0.875rem;
		font-weight: 700;
		text-align: center;
	}
</style>
