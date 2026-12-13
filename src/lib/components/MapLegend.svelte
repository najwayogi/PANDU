<script lang="ts">
	import Tent from '~icons/lucide/tent';

	/** `officer` menampilkan penanda peta petugas. */
	let { officer = false }: { officer?: boolean } = $props();
</script>

<div class="legend card-inner">
	<h3>Legenda</h3>
	<ul>
		<li><span class="zone krb3" aria-hidden="true"></span> KRB III (arsir silang)</li>
		<li><span class="zone krb2" aria-hidden="true"></span> KRB II (arsir miring)</li>
		<li><span class="zone krb1" aria-hidden="true"></span> KRB I (arsir miring balik)</li>
		<li>
			<span class="pos" aria-hidden="true"><Tent width="14" height="14" /></span> Pos pengungsian
		</li>
		{#if officer}
			<li><span class="square" aria-hidden="true"></span> Fasilitas (faskes, sekolah, kumpul)</li>
		{:else}
			<li><span class="me" aria-hidden="true"></span> Posisi Anda</li>
			<li><span class="line" aria-hidden="true"></span> Arah lurus, bukan rute</li>
		{/if}
		<li><span class="data" aria-hidden="true"></span> Data lapangan (bukan resmi)</li>
		{#if officer}
			<li><span class="waiting" aria-hidden="true"></span> Belum diverifikasi</li>
		{/if}
	</ul>
	<p class="muted">Zona bahaya adalah ilustrasi, bukan peta KRB resmi. Jangan melewati area berarsir.</p>
</div>

<style>
	.legend {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 8px 12px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 0.875rem;
	}
	li {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	span {
		display: inline-flex;
		flex: none;
		align-items: center;
		justify-content: center;
		width: 26px;
		height: 20px;
	}
	.zone {
		border: 2px solid;
		border-radius: 4px;
	}
	.krb3 {
		border-color: #8f0a41;
		background:
			repeating-linear-gradient(45deg, transparent 0 4px, #8f0a41 4px 5px),
			repeating-linear-gradient(-45deg, transparent 0 4px, #8f0a41 4px 5px), rgb(214 18 94 / 0.35);
	}
	.krb2 {
		border-color: #a8487a;
		background:
			repeating-linear-gradient(-45deg, transparent 0 4px, #a8487a 4px 5px), rgb(244 166 200 / 0.55);
	}
	.krb1 {
		border-color: #7d7000;
		background:
			repeating-linear-gradient(45deg, transparent 0 4px, #7d7000 4px 5px), rgb(255 230 0 / 0.45);
	}
	.pos {
		width: 24px;
		height: 24px;
		margin: 0 1px;
		border-radius: 50%;
		background: #0b1220;
		color: #fff;
	}
	.square {
		width: 20px;
		height: 20px;
		margin: 0 3px;
		border: 2px solid #0b1220;
		border-radius: 5px;
		background: #fff;
	}
	.data,
	.waiting {
		width: 20px;
		height: 20px;
		margin: 0 3px;
		border-radius: 6px;
		background: #0b1220;
	}
	.waiting {
		border: 3px dotted #0b1220;
		background: #fff;
	}
	.me {
		width: 18px;
		height: 18px;
		margin: 0 4px;
		border: 3px solid #fff;
		border-radius: 50%;
		background: var(--map-user);
		box-shadow: 0 0 0 1px var(--border);
	}
	.line {
		height: 0;
		border-top: 4px dashed var(--map-user);
	}
</style>
