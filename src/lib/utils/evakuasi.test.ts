import { describe, expect, it } from 'vitest';
import { progress, totalFor, totalsByUser } from './evakuasi.ts';

const event = (id: string, byUserId: string, delta: number, locationId = 'desa-1') => ({
	id,
	byUserId,
	delta,
	locationId
});

describe('total evakuasi', () => {
	const events = [
		event('a', 'u1', 20),
		event('b', 'u2', 15),
		event('c', 'u1', -5),
		event('d', 'u2', 7, 'desa-2')
	];

	it('menjumlahkan delta, termasuk koreksi, per lokasi dan per petugas', () => {
		expect(totalFor(events, 'desa-1')).toBe(30);
		expect(totalFor(events, 'desa-3')).toBe(0);
		expect(totalsByUser(events).get('u1')).toBe(15);
	});

	it('tidak menghitung dua kali event yang sama', () => {
		expect(totalFor([...events, events[0]], 'desa-1')).toBe(30);
	});

	it('hanya memberi persentase bila perkiraan total ada', () => {
		expect(progress(30, 60)).toBe(0.5);
		expect(progress(90, 60)).toBe(1);
		expect(progress(30)).toBeNull();
		expect(progress(30, 0)).toBeNull();
	});
});
