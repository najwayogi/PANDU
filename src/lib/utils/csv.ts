/** Impor/ekspor CSV titik (khusus operator), tanpa library. */
import type { HambatanKind, MapPoint, NewPoint, PointType } from '#lib/api/types.ts';
import { validatePoint, type Bbox } from './titik.ts';

export const CSV_MAX_BYTES = 200 * 1024;
export const CSV_MAX_ROWS = 500;
export const CSV_COLUMNS = [
	'type',
	'name',
	'lat',
	'lng',
	'capacity',
	'occupancy',
	'estimatedTotal',
	'hambatanKind',
	'radiusM',
	'note'
] as const;
type Column = (typeof CSV_COLUMNS)[number];

/** Aturan RFC 4180: isian boleh dikutip, kutip ganda ditulis dua kali. */
export function parseCsv(text: string): string[][] {
	const rows: string[][] = [];
	let row: string[] = [];
	let cell = '';
	let quoted = false;
	const source = text.replace(/^﻿/, '');
	for (let i = 0; i < source.length; i++) {
		const char = source[i];
		if (quoted) {
			if (char !== '"') cell += char;
			else if (source[i + 1] === '"') cell += source[++i];
			else quoted = false;
		} else if (char === '"' && !cell) quoted = true;
		else if (char === ',') {
			row.push(cell);
			cell = '';
		} else if (char === '\n' || char === '\r') {
			if (char === '\r' && source[i + 1] === '\n') i++;
			rows.push([...row, cell]);
			row = [];
			cell = '';
		} else cell += char;
	}
	if (cell || row.length) rows.push([...row, cell]);
	return rows.filter((cells) => cells.some((value) => value.trim()));
}

/** Teks yang diawali = + - @ bisa dijalankan sebagai rumus oleh aplikasi lembar kerja. */
const FORMULA = /^[=+\-@\t\r]/;
const quote = (value: string) =>
	/[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
const safeText = (value: string) => (FORMULA.test(value) ? `'${value}` : value);
const unsafeText = (value: string) =>
	value.startsWith("'") && FORMULA.test(value.slice(1)) ? value.slice(1) : value;

export function toCsv(points: MapPoint[]): string {
	const lines = points.map((point) =>
		CSV_COLUMNS.map((column) => {
			const value = point[column];
			if (value === undefined) return '';
			// Angka dibiarkan apa adanya (lintang negatif bukan rumus).
			const text = String(value);
			return quote(column === 'name' || column === 'note' ? safeText(text) : text);
		}).join(',')
	);
	return [CSV_COLUMNS.join(','), ...lines].join('\r\n') + '\r\n';
}

export interface CsvRow {
	/** Nomor baris di berkas (baris judul = 1). */
	line: number;
	point: NewPoint;
	error: string;
}

export function checkCsvFile(file: { name: string; size: number; type: string }): string {
	const types = ['', 'text/csv', 'text/plain', 'application/csv', 'application/vnd.ms-excel'];
	if (!file.name.toLowerCase().endsWith('.csv') || !types.includes(file.type)) {
		return 'Hanya berkas .csv yang diterima.';
	}
	if (file.size > CSV_MAX_BYTES) return `Berkas maksimal ${CSV_MAX_BYTES / 1024} KB.`;
	return '';
}

export function readPointRows(
	text: string,
	box: Bbox,
	newId: () => string = () => crypto.randomUUID()
): { rows: CsvRow[]; error: string } {
	const [header, ...body] = parseCsv(text);
	const fail = (error: string) => ({ rows: [], error });
	if (!header) return fail('Berkas kosong.');
	const names = header.map((name) => name.trim());
	const missing = (['type', 'name', 'lat', 'lng'] as const).filter((name) => !names.includes(name));
	if (missing.length) return fail(`Kolom wajib tidak ada: ${missing.join(', ')}.`);
	const unknown = names.filter((name) => !(CSV_COLUMNS as readonly string[]).includes(name));
	if (unknown.length) return fail(`Kolom tidak dikenal: ${unknown.join(', ')}.`);
	if (!body.length) return fail('Tidak ada baris data.');
	if (body.length > CSV_MAX_ROWS) return fail(`Maksimal ${CSV_MAX_ROWS} baris per berkas.`);

	const capturedAt = new Date().toISOString();
	const rows = body.map((cells, index) => {
		const get = (column: Column) => (cells[names.indexOf(column)] ?? '').trim();
		const number = (column: Column) => (get(column) ? Number(get(column)) : undefined);
		const point: NewPoint = {
			id: newId(),
			type: get('type') as PointType,
			name: unsafeText(get('name')),
			lat: number('lat') ?? NaN,
			lng: number('lng') ?? NaN,
			capacity: number('capacity'),
			occupancy: number('occupancy'),
			estimatedTotal: number('estimatedTotal'),
			hambatanKind: (get('hambatanKind') as HambatanKind) || undefined,
			radiusM: number('radiusM'),
			note: unsafeText(get('note')) || undefined,
			capturedAt
		};
		return { line: index + 2, point, error: validatePoint(point, box) };
	});
	return { rows, error: '' };
}
