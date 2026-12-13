<script lang="ts">
	import { onDestroy } from 'svelte';
	import type { LatLng } from '#lib/api/types.ts';
	import { bearing, directionName } from '#lib/utils/geo.ts';
	import Compass from '~icons/lucide/compass';
	import IconBox from './IconBox.svelte';

	interface Props {
		position?: LatLng | null;
		target?: (LatLng & { name: string }) | null;
	}

	let { position = null, target = null }: Props = $props();

	let phase = $state<'idle' | 'waiting' | 'active' | 'unavailable' | 'denied'>('idle');
	let heading = $state(0);
	let timer: ReturnType<typeof setTimeout> | undefined;

	const targetBearing = $derived(
		position && target ? Math.round(bearing(position, target)) : null
	);

	type OrientationEvent = DeviceOrientationEvent & { webkitCompassHeading?: number };

	function onorientation(event: Event) {
		const e = event as OrientationEvent;
		let value: number;
		if (typeof e.webkitCompassHeading === 'number') value = e.webkitCompassHeading;
		else if (e.absolute && e.alpha !== null) value = 360 - e.alpha;
		else return; // Sudut relatif tidak menunjuk utara, jadi diabaikan.
		heading = Math.round(value + (screen.orientation?.angle ?? 0) + 360) % 360;
		phase = 'active';
		clearTimeout(timer);
	}

	const events = ['deviceorientationabsolute', 'deviceorientation'];

	function stop() {
		events.forEach((name) => window.removeEventListener(name, onorientation));
		clearTimeout(timer);
	}

	/* Harus dipanggil dari ketukan pengguna: iOS menolak permintaan izin di luar itu. */
	async function start() {
		if (typeof DeviceOrientationEvent === 'undefined') {
			phase = 'unavailable';
			return;
		}
		const api = DeviceOrientationEvent as unknown as {
			requestPermission?: () => Promise<'granted' | 'denied'>;
		};
		if (api.requestPermission) {
			const answer = await api.requestPermission().catch(() => 'denied' as const);
			if (answer !== 'granted') {
				phase = 'denied';
				return;
			}
		}
		stop();
		phase = 'waiting';
		events.forEach((name) => window.addEventListener(name, onorientation));
		timer = setTimeout(() => {
			stop();
			phase = 'unavailable';
		}, 3000);
	}

	onDestroy(() => {
		if (typeof window !== 'undefined') stop();
	});
</script>

<section class="compass card" aria-labelledby="compass-title" id="kompas">
	<header>
		<IconBox icon={Compass} />
		<h2 id="compass-title">Kompas</h2>
	</header>

	{#if phase === 'active'}
		<svg viewBox="0 0 200 200" aria-hidden="true">
			<path class="front" d="M100 2 L92 16 L108 16 Z" />
			<circle cx="100" cy="100" r="78" />
			<g transform="rotate({-heading} 100 100)">
				<text x="100" y="40">U</text>
				<text x="164" y="104">T</text>
				<text x="100" y="168">S</text>
				<text x="36" y="104">B</text>
				{#if targetBearing !== null}
					<g transform="rotate({targetBearing} 100 100)">
						<path class="needle" d="M100 48 L112 100 L100 90 L88 100 Z" />
					</g>
				{/if}
			</g>
		</svg>
		<p>Depan HP menghadap <strong>{directionName(heading)} ({heading}°)</strong></p>
		<p class="muted">
			Kurang tepat? Jauhkan dari logam, lalu gerakkan HP membentuk angka 8 beberapa kali.
		</p>
	{:else}
		{#if phase === 'denied'}
			<p role="alert">Izin sensor ditolak. Ubah di pengaturan browser, lalu coba lagi.</p>
		{:else if phase === 'unavailable'}
			<p role="alert">
				Sensor kompas tidak tersedia di perangkat ini. Pakai arah mata angin di bawah dengan bantuan
				tanda di sekitar Anda.
			</p>
		{:else}
			<p class="muted">Pegang HP mendatar, lalu aktifkan kompas.</p>
		{/if}
		<button type="button" class="btn btn-secondary btn-block" onclick={start} disabled={phase === 'waiting'}>
			{phase === 'waiting' ? 'Membaca sensor…' : 'Aktifkan kompas'}
		</button>
	{/if}

	{#if target && targetBearing !== null}
		<p class="card-inner">
			{target.name}: arah <strong>{directionName(targetBearing)} ({targetBearing}°)</strong> dari
			posisi Anda. Ini arah lurus, bukan rute jalan.
		</p>
	{/if}
</section>

<style>
	.compass {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	header {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	svg {
		align-self: center;
		width: min(220px, 100%);
	}
	circle {
		fill: var(--surface);
		stroke: var(--border);
		stroke-width: 2;
	}
	text {
		fill: var(--text);
		font-size: 18px;
		font-weight: 800;
		text-anchor: middle;
	}
	.front {
		fill: var(--text);
	}
	.needle {
		fill: var(--map-user);
		stroke: #fff;
		stroke-width: 2;
	}
</style>
