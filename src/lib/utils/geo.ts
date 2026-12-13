import type { LatLng } from '#lib/api/types.ts';

/** Jarak garis lurus (haversine), dalam km. Dihitung di perangkat. */
export function distanceKm(a: LatLng, b: LatLng): number {
	const rad = Math.PI / 180;
	const dLat = (b.lat - a.lat) * rad;
	const dLng = (b.lng - a.lng) * rad;
	const h =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
	return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function formatDistance(km: number): string {
	if (km < 1) return `${Math.round(km * 1000)} m`;
	return `${km.toLocaleString('id-ID', { maximumFractionDigits: 1 })} km`;
}

/** Arah dari titik a ke b, 0–360 derajat dari utara. */
export function bearing(a: LatLng, b: LatLng): number {
	const rad = Math.PI / 180;
	const dLng = (b.lng - a.lng) * rad;
	const y = Math.sin(dLng) * Math.cos(b.lat * rad);
	const x =
		Math.cos(a.lat * rad) * Math.sin(b.lat * rad) -
		Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos(dLng);
	return (Math.atan2(y, x) / rad + 360) % 360;
}

const directions = [
	'Utara',
	'Timur Laut',
	'Timur',
	'Tenggara',
	'Selatan',
	'Barat Daya',
	'Barat',
	'Barat Laut'
];

export function directionName(degrees: number): string {
	return directions[Math.round(degrees / 45) % 8];
}
