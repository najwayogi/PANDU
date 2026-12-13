/** Skenario simulasi letusan. Murni di perangkat: tidak ada yang dikirim atau disimpan sebagai data asli. */
import type { ImpactEstimate, LatLng, VolcanoStatus } from '#lib/api/types.ts';
import { distanceKm } from './geo.ts';

/** Posisi pengguna selama simulasi: sisi tenggara Semeru, di dalam cakupan peta jalan. */
export const DEMO_POSITION = { lat: -8.21, lng: 113.03 };

export function simulatedEruption(startedAt: string, summit: LatLng) {
	const km = distanceKm(summit, DEMO_POSITION);
	const status: VolcanoStatus = {
		level: 4,
		name: 'Awas (SIMULASI)',
		recommendation:
			'SIMULASI, bukan pengumuman MAGMA. Gunung Semeru meletus.\n1. Segera menuju posko lewat rute yang disarankan.\n2. Jauhi Besuk Kobokan dan aliran sungai.\n3. Pakai masker dan lindungi mata dari abu.',
		updatedAt: startedAt,
		source: 'MAGMA Indonesia'
	};
	// Kecepatan lahar sama dengan perkiraan di backend (60 dan 20 km/jam, garis lurus).
	const estimate: ImpactEstimate = {
		minMinutes: Math.floor((km / 60) * 60),
		maxMinutes: Math.ceil((km / 20) * 60),
		scope: 'lava-lahar',
		computedAt: startedAt
	};
	return { status, estimate };
}
