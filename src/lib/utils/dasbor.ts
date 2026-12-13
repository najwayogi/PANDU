/** Turunan data untuk dashboard operator. Murni, agar bisa diuji dan dipakai ulang. */
import type {
	Assignment,
	EvacuationEvent,
	Instruction,
	KrbZone,
	LocationState,
	LocationStatus,
	MapPoint,
	OfficerAccount
} from '#lib/api/types.ts';
import { progress, totalsByLocation, totalsByUser } from './evakuasi.ts';
import { distanceKm } from './geo.ts';

/** Petugas yang tidak sinkron lebih lama dari ini dianggap tertinggal. */
export const LAG_MINUTES = 10;
export const NEARLY_FULL = 0.9;

export const locationStateLabels: Record<LocationState, string> = {
	belum_dicek: 'Belum dicek',
	sedang_dievakuasi: 'Sedang dievakuasi',
	sudah_kosong: 'Sudah kosong',
	butuh_bantuan: 'Butuh bantuan'
};

const minutesSince = (iso: string, now: number) => (now - Date.parse(iso)) / 60_000;

export interface ReportGroup {
	/** Laporan paling lama; yang lain digabung ke sini. */
	lead: MapPoint;
	members: MapPoint[];
	count: number;
	/** Selang antara laporan pertama dan terakhir. */
	spanMinutes: number;
}

/**
 * Semua entri yang menunggu, paling lama lebih dulu. Hambatan sejenis yang berdekatan menjadi
 * satu entri; jenis lain dan usulan berdiri sendiri.
 */
export function groupReports(points: MapPoint[], radiusM: number): ReportGroup[] {
	const groups: MapPoint[][] = [];
	const waiting = points
		.filter((point) => point.status === 'menunggu')
		.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
	const groupable = (point: MapPoint) => point.type === 'hambatan' && !point.proposal;
	for (const point of waiting) {
		const group =
			groupable(point) &&
			groups.find(
				([lead]) =>
					groupable(lead) &&
					lead.hambatanKind === point.hambatanKind &&
					distanceKm(lead, point) * 1000 <= radiusM
			);
		if (group) group.push(point);
		else groups.push([point]);
	}
	return groups.map((members) => ({
		lead: members[0],
		members,
		count: members.reduce((sum, point) => sum + (point.reportCount ?? 1), 0),
		spanMinutes: Math.round(
			(Date.parse(members[members.length - 1].createdAt) - Date.parse(members[0].createdAt)) /
				60_000
		)
	}));
}

export const laggingOfficers = (accounts: OfficerAccount[], now: number) =>
	accounts.filter(
		(account) =>
			account.state === 'aktif' &&
			!!account.lastSyncAt &&
			minutesSince(account.lastSyncAt, now) > LAG_MINUTES
	);

const isPlace = (point: MapPoint) =>
	point.status === 'aktif' && (point.type === 'desa' || point.type === 'area_kritis');

export interface FieldData {
	points: MapPoint[];
	events: EvacuationEvent[];
	statuses: LocationStatus[];
	assignments: Assignment[];
	instructions: Instruction[];
}

/**
 * Lokasi yang sedang dikerjakan (ditugaskan, punya catatan, atau berstatus belum selesai) tetapi
 * tidak ada pembaruan lebih dari `staleMinutes`. Desa yang belum disentuh sama sekali tidak dihitung.
 */
export function staleLocations(data: FieldData, staleMinutes: number, now: number) {
	const statuses = new Map(data.statuses.map((item) => [item.locationId, item]));
	return data.points.filter(isPlace).flatMap((point) => {
		const status = statuses.get(point.id);
		if (status?.status === 'sudah_kosong') return [];
		const times = [
			status?.updatedAt,
			...data.events.filter((e) => e.locationId === point.id).map((e) => e.serverAt),
			...data.assignments.filter((a) => a.locationIds.includes(point.id)).map((a) => a.sentAt)
		].filter((time): time is string => !!time);
		if (!times.length) return [];
		const last = times.reduce((a, b) => (a > b ? a : b));
		const minutes = Math.floor(minutesSince(last, now));
		return minutes > staleMinutes ? [{ point, minutes }] : [];
	});
}

export const fullPosts = (points: MapPoint[]) =>
	points.filter(
		(point) =>
			point.type === 'posko' &&
			point.status === 'aktif' &&
			!!point.capacity &&
			(point.occupancy ?? 0) / point.capacity >= NEARLY_FULL
	);

export interface LocationProgress {
	point: MapPoint;
	total: number;
	/** `null` bila perkiraan penghuni belum diisi. */
	ratio: number | null;
	status: LocationState;
	contributions: { userId: string; total: number }[];
}

export interface ZoneProgress {
	/** `undefined` = di luar zona. */
	zone?: KrbZone;
	total: number;
	/** Hanya bila SEMUA lokasi di zona ini punya perkiraan. */
	estimated: number | null;
	locations: LocationProgress[];
}

/** Desa dan area kritis aktif per zona, urut prioritas III, II, I, lalu luar zona. */
export function zoneProgress(data: FieldData): ZoneProgress[] {
	const totals = totalsByLocation(data.events);
	const statuses = new Map(data.statuses.map((item) => [item.locationId, item.status]));
	const places = data.points.filter(isPlace).sort((a, b) => a.name.localeCompare(b.name));
	return ([3, 2, 1, undefined] as const).flatMap((zone) => {
		const locations: LocationProgress[] = places
			.filter((point) => point.zonaKRB === zone)
			.map((point) => {
				const total = totals.get(point.id) ?? 0;
				const byUser = totalsByUser(data.events.filter((e) => e.locationId === point.id));
				return {
					point,
					total,
					ratio: progress(total, point.estimatedTotal),
					status: statuses.get(point.id) ?? 'belum_dicek',
					contributions: [...byUser].map(([userId, sum]) => ({ userId, total: sum }))
				};
			});
		if (!locations.length) return [];
		const complete = locations.every((item) => item.point.estimatedTotal);
		return [
			{
				zone,
				total: locations.reduce((sum, item) => sum + item.total, 0),
				estimated: complete
					? locations.reduce((sum, item) => sum + item.point.estimatedTotal!, 0)
					: null,
				locations
			}
		];
	});
}
