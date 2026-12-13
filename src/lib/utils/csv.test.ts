import { describe, expect, it } from 'vitest';
import type { MapPoint } from '#lib/api/types.ts';
import { checkCsvFile, parseCsv, readPointRows, toCsv } from './csv.ts';

const box = { west: 112.75, south: -8.4, east: 113.25, north: -7.95 };
const point = {
	type: 'desa',
	name: '=2+2, "uji"',
	lat: -8.2,
	lng: 113,
	estimatedTotal: 10
} as MapPoint;

describe('csv', () => {
	it('ekspor lalu impor kembali tanpa mengubah isi, rumus dinetralkan', () => {
		const text = toCsv([point]);
		expect(parseCsv(text)[1][1].startsWith("'=")).toBe(true);
		const { rows, error } = readPointRows(text, box, () => 'id');
		expect(error).toBe('');
		expect(rows[0]).toMatchObject({ line: 2, error: '' });
		expect(rows[0].point).toMatchObject({ name: point.name, lat: -8.2, estimatedTotal: 10 });
	});

	it('melaporkan galat per baris dan galat berkas', () => {
		const text = 'type,name,lat,lng\r\ndesa,Uji,-8.2,113\r\nx,Uji,-8.2,113\r\ndesa,Uji,,113';
		const { rows } = readPointRows(text, box);
		expect(rows.map((row) => !!row.error)).toEqual([false, true, true]);
		expect(readPointRows('nama,lat\n1,2', box).error).toContain('Kolom wajib');
		expect(checkCsvFile({ name: 'a.exe', size: 1, type: '' })).not.toBe('');
		expect(checkCsvFile({ name: 'a.csv', size: 999_999, type: 'text/csv' })).not.toBe('');
		expect(checkCsvFile({ name: 'a.csv', size: 10, type: 'text/csv' })).toBe('');
	});
});
