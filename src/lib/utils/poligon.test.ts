import { describe, expect, it } from 'vitest';
import { pointInRing, zoneAt, type Ring } from './poligon.ts';

const square = (size: number): Ring => [
	[-size, -size],
	[size, -size],
	[size, size],
	[-size, size],
	[-size, -size]
];
const at = (lng: number, lat: number) => ({ lat, lng });

describe('pointInRing', () => {
	it('membedakan dalam, luar, dan garis batas', () => {
		expect(pointInRing(at(0, 0), square(1))).toBe(true);
		expect(pointInRing(at(2, 0), square(1))).toBe(false);
		expect(pointInRing(at(1, 0), square(1))).toBe(true);
	});

	it('menangani poligon cekung', () => {
		const u: Ring = [[0, 0], [3, 0], [3, 3], [2, 3], [2, 1], [1, 1], [1, 3], [0, 3]];
		expect(pointInRing(at(1.5, 2), u)).toBe(false);
		expect(pointInRing(at(0.5, 2), u)).toBe(true);
	});
});

describe('zoneAt', () => {
	const rings = { 1: square(3), 2: square(2), 3: square(1) };

	it('mengambil zona paling berbahaya', () => {
		expect(zoneAt(at(0, 0), rings)).toBe(3);
		expect(zoneAt(at(1.5, 0), rings)).toBe(2);
		expect(zoneAt(at(2.5, 0), rings)).toBe(1);
		expect(zoneAt(at(4, 0), rings)).toBeUndefined();
	});
});
