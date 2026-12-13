import { describe, expect, it } from 'vitest';
import type { EvacuationEvent, MapPoint } from '#lib/api/types.ts';
import { fullPosts, groupReports, staleLocations, zoneProgress } from './dasbor.ts';

const NOW = Date.parse('2026-01-01T10:00:00Z');
const at = (minutesAgo: number) => new Date(NOW - minutesAgo * 60_000).toISOString();
const point = (id: string, data: Partial<MapPoint> = {}): MapPoint => ({
	id,
	type: 'hambatan',
	name: id,
	lat: -8.2,
	lng: 113,
	status: 'menunggu',
	source: 'warga',
	version: 1,
	hambatanKind: 'jalan_putus',
	createdAt: at(30),
	updatedAt: at(30),
	...data
});
const event = (id: string, delta: number, byUserId: string): EvacuationEvent => ({
	id,
	locationId: 'desa',
	delta,
	byUserId,
	capturedAt: at(40),
	serverAt: at(40),
	syncState: 'synced'
});
const data = (points: MapPoint[], events: EvacuationEvent[] = []) => ({
	points,
	events,
	statuses: [],
	assignments: [],
	instructions: []
});

describe('dasbor', () => {
	it('mengelompokkan hambatan sejenis yang berdekatan', () => {
		const groups = groupReports(
			[
				point('b', { createdAt: at(10), lat: -8.2003 }),
				point('a', { createdAt: at(22) }),
				point('jauh', { lat: -8.3 }),
				point('lain', { hambatanKind: 'lahar_melintas' }),
				point('aktif', { status: 'aktif' })
			],
			100
		);
		expect(groups).toHaveLength(3);
		const first = groups.find((group) => group.lead.id === 'a')!;
		expect(first).toMatchObject({ count: 2, spanMinutes: 12 });
	});

	it('menampilkan persentase zona hanya bila semua perkiraan terisi', () => {
		const desa = point('desa', { type: 'desa', status: 'aktif', zonaKRB: 3, estimatedTotal: 20 });
		const events = [event('1', 8, 'a'), event('2', -3, 'b')];
		const [zone] = zoneProgress(data([desa], events));
		expect(zone).toMatchObject({ zone: 3, total: 5, estimated: 20 });
		expect(zone.locations[0].contributions).toEqual([
			{ userId: 'a', total: 8 },
			{ userId: 'b', total: -3 }
		]);
		const kosong = point('k', { type: 'desa', status: 'aktif', zonaKRB: 3 });
		expect(zoneProgress(data([desa, kosong]))[0].estimated).toBeNull();
	});

	it('menandai lokasi basi dan posko hampir penuh', () => {
		const desa = point('desa', { type: 'desa', status: 'aktif' });
		const untouched = point('diam', { type: 'desa', status: 'aktif' });
		const stale = staleLocations(data([desa, untouched], [event('1', 1, 'a')]), 30, NOW);
		expect(stale.map((item) => [item.point.id, item.minutes])).toEqual([['desa', 40]]);
		const posko = (id: string, occupancy: number) =>
			point(id, { type: 'posko', status: 'aktif', capacity: 100, occupancy });
		expect(fullPosts([posko('penuh', 90), posko('longgar', 89)]).map((p) => p.id)).toEqual([
			'penuh'
		]);
	});
});
