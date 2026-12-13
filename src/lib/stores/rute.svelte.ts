/** Rute jalan yang mengikuti asal dan tujuan. Dipakai peta warga dan peta petugas. */
import { getRoadRoute, type RoadRoute } from '#lib/api/client.ts';
import type { LatLng } from '#lib/api/types.ts';
import { untrack } from 'svelte';

/** Panggil saat inisialisasi komponen. `current` = null selama belum ada rute jalan. */
export function roadRoute(from: () => LatLng | null, to: () => LatLng | null) {
	let road = $state.raw<RoadRoute | null>(null);
	// Kunci teks: daftar titik yang dimuat ulang tidak boleh meminta rute yang sama lagi.
	const key = $derived.by(() => {
		const a = from();
		const b = to();
		return a && b ? `${a.lat},${a.lng}|${b.lat},${b.lng}` : '';
	});

	$effect(() => {
		const wanted = key;
		road = null;
		if (!wanted) return;
		let current = true;
		void untrack(() => getRoadRoute(from()!, to()!)).then((found) => {
			if (current) road = found;
		});
		return () => (current = false);
	});

	return {
		get current() {
			return road;
		}
	};
}
