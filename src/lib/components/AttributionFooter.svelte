<script lang="ts">
	import { formatDateTime } from '#lib/utils/time.ts';

	let { updatedAt = null }: { updatedAt?: string | null } = $props();
</script>

<footer class="attribution">
	<p>Sumber: MAGMA Indonesia</p>
	<p>Diperbarui: {updatedAt ? formatDateTime(updatedAt) : 'belum tersedia'}</p>
</footer>

<style>
	.attribution {
		padding: 12px 4px;
		color: var(--text-2);
		font-size: 0.8125rem;
		text-align: center;
	}
</style>
