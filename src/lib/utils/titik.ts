/** Aturan titik yang dipakai bersama oleh mock (tiruan server) dan formulir. */
import type {
	HambatanKind,
	LatLng,
	MapPoint,
	PointPatch,
	PointType,
	Role
} from '#lib/api/types.ts';
import { distanceKm } from './geo.ts';

export const pointTypes: PointType[] = ['posko', 'desa', 'area_kritis', 'hambatan'];
export const hambatanLabels: Record<HambatanKind, string> = {
	jalan_putus: 'Jalan putus',
	jembatan_rusak: 'Jembatan rusak',
	lahar_melintas: 'Lahar melintas',
	jalan_tertutup: 'Jalan tertutup',
	lainnya: 'Lainnya'
};
export const NOTE_MAX = 140;
export const COUNT_MAX = 100_000;

export interface Bbox {
	west: number;
	south: number;
	east: number;
	north: number;
}

export function parseBbox(text: string): Bbox {
	const [west, south, east, north] = text.split(',').map(Number);
	if (![west, south, east, north].every(Number.isFinite) || west >= east || south >= north) {
		throw new Error('PUBLIC_AREA_BBOX harus "barat,selatan,timur,utara".');
	}
	return { west, south, east, north };
}

export const inBbox = ({ lat, lng }: LatLng, box: Bbox): boolean =>
	lat >= box.south && lat <= box.north && lng >= box.west && lng <= box.east;

const isWhole = (n: number, min: number, max = COUNT_MAX) =>
	Number.isInteger(n) && n >= min && n <= max;

/** Pesan galat pertama, atau string kosong bila sah. */
export function validatePoint(
	point: PointPatch & { type: PointType; name: string; lat: number; lng: number },
	box: Bbox
): string {
	if (!pointTypes.includes(point.type)) return 'Jenis titik tidak dikenal.';
	const name = point.name.trim();
	if (name.length < 2 || name.length > 60) return 'Nama harus 2–60 karakter.';
	if (!inBbox(point, box)) return 'Lokasi berada di luar wilayah Semeru.';
	if ((point.note?.length ?? 0) > NOTE_MAX) return `Catatan maksimal ${NOTE_MAX} karakter.`;
	if (point.capacity !== undefined && !isWhole(point.capacity, 1)) return 'Kapasitas tidak sah.';
	if (point.occupancy !== undefined && !isWhole(point.occupancy, 0)) return 'Keterisian tidak sah.';
	if (point.estimatedTotal !== undefined && !isWhole(point.estimatedTotal, 1)) {
		return 'Perkiraan total penghuni tidak sah.';
	}
	if (point.type === 'hambatan') {
		if (!point.hambatanKind || !(point.hambatanKind in hambatanLabels)) {
			return 'Pilih jenis hambatan.';
		}
		if (point.radiusM === undefined || !isWhole(point.radiusM, 5, 5000)) {
			return 'Radius harus 5–5000 meter.';
		}
	}
	return '';
}

/** Titik sejenis (aktif atau menunggu) dalam radius: kemungkinan ganda. */
export function findDuplicates(
	points: MapPoint[],
	candidate: LatLng & { type: PointType; id?: string },
	radiusM: number
): MapPoint[] {
	return points.filter(
		(point) =>
			point.id !== candidate.id &&
			point.type === candidate.type &&
			(point.status === 'aktif' || point.status === 'menunggu') &&
			!point.proposal &&
			distanceKm(candidate, point) * 1000 <= radiusM
	);
}

/** Aturan visibilitas. Backend WAJIB menerapkan aturan yang sama. */
export function isVisible(point: MapPoint, role: Role, userId?: string, now = Date.now()): boolean {
	if (role === 'operator') return true;
	if (point.proposal) return false;
	const expired = !!point.expiresAt && Date.parse(point.expiresAt) <= now;
	if (role === 'warga') {
		return point.status === 'aktif' && point.type !== 'area_kritis' && !expired;
	}
	if (point.status === 'aktif') return !expired;
	// Petugas juga melihat titik miliknya yang masih menunggu, agar tidak terasa hilang.
	return point.status === 'menunggu' && (point.type === 'hambatan' || point.createdBy === userId);
}
