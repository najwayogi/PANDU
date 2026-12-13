<script lang="ts">
	let { page = $bindable(), pages }: { page: number; pages: number } = $props();
</script>

{#if pages > 1}
	<div class="pager">
		<button
			type="button"
			class="btn btn-secondary"
			disabled={page <= 0}
			onclick={() => (page = Math.min(page, pages - 1) - 1)}
		>
			Sebelumnya
		</button>
		<span>Halaman {Math.min(page, pages - 1) + 1} dari {pages}</span>
		<button
			type="button"
			class="btn btn-secondary"
			disabled={page >= pages - 1}
			onclick={() => (page = page + 1)}
		>
			Berikutnya
		</button>
	</div>
{/if}

<style>
	.pager {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
</style>
