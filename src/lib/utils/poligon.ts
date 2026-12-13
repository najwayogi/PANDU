/** Point-in-polygon ringan (ray casting), tanpa library geospasial. */
import type { KrbZone, LatLng } from '#lib/api/types.ts';

/** Cincin [lng, lat]; titik penutup boleh ada atau tidak. */
export type Ring = [number, number][];

/** Titik tepat di garis batas dianggap DI DALAM: untuk zona bahaya, lebih aman memperingatkan. */
export function pointInRing({ lat, lng }: LatLng, ring: Ring): boolean {
	let inside = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [xi, yi] = ring[i];
		const [xj, yj] = ring[j];
		const cross = (xj - xi) * (lat - yi) - (yj - yi) * (lng - xi);
		if (
			Math.abs(cross) < 1e-12 &&
			lng >= Math.min(xi, xj) &&
			lng <= Math.max(xi, xj) &&
			lat >= Math.min(yi, yj) &&
			lat <= Math.max(yi, yj)
		) {
			return true;
		}
		if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
			inside = !inside;
		}
	}
	return inside;
}

/** Zona paling berbahaya (III > II > I) yang memuat titik; `undefined` bila di luar semua zona. */
export function zoneAt(point: LatLng, rings: Record<KrbZone, Ring>): KrbZone | undefined {
	return ([3, 2, 1] as const).find((zone) => pointInRing(point, rings[zone]));
}
