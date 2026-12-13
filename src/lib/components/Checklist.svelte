<script lang="ts">
	export interface ChecklistItem {
		id: string;
		label: string;
		note?: string;
	}

	interface Props {
		title: string;
		items: ChecklistItem[];
		/** id item yang sudah dicentang; penyimpanan diurus pemanggil. */
		checked?: string[];
		onchange?: (checked: string[]) => void;
	}

	let { title, items, checked = $bindable([]), onchange }: Props = $props();

	const done = $derived(items.filter((item) => checked.includes(item.id)).length);

	function toggle(id: string, value: boolean) {
		checked = value ? [...checked, id] : checked.filter((other) => other !== id);
		onchange?.(checked);
	}
</script>

<fieldset class="checklist card">
	<legend class="sr-only">{title}</legend>
	<div class="head" aria-hidden="true">
		<h3>{title}</h3>
		<span class="chip">{done}/{items.length}</span>
	</div>
	<ul>
		{#each items as item (item.id)}
			<li>
				<label>
					<input
						type="checkbox"
						checked={checked.includes(item.id)}
						onchange={(event) => toggle(item.id, event.currentTarget.checked)}
					/>
					<span>
						{item.label}
						{#if item.note}<small>{item.note}</small>{/if}
					</span>
				</label>
			</li>
		{/each}
	</ul>
	<p class="sr-only" role="status">{done} dari {items.length} selesai</p>
</fieldset>

<style>
	.checklist {
		min-width: 0;
		margin: 0;
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	ul {
		margin: 8px 0 0;
		padding: 0;
		list-style: none;
	}
	li + li {
		border-top: 1px solid var(--border);
	}
	label {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: var(--tap);
		padding: 8px 0;
		cursor: pointer;
	}
	input {
		flex: none;
		width: 24px;
		height: 24px;
		accent-color: var(--primary);
	}
	small {
		display: block;
		color: var(--text-2);
	}
</style>
