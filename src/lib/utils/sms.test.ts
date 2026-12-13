import { describe, expect, it } from 'vitest';
import { formatSmsReport, parseSmsReport } from './sms.ts';

const now = new Date('2026-12-13T12:00:00Z');
const sample = 'PANDU HAMBATAN | JALAN-PUTUS | -8.12345,113.12345 | 13/12 14:05 | catatan singkat';

describe('parseSmsReport', () => {
	it('membaca contoh format (waktu WIB)', () => {
		const result = parseSmsReport(sample, now);
		expect(result.ok).toBe(true);
		expect(result.value).toEqual({
			hambatanKind: 'jalan_putus',
			lat: -8.12345,
			lng: 113.12345,
			capturedAt: '2026-12-13T07:05:00.000Z',
			note: 'catatan singkat'
		});
	});

	it('bolak-balik dengan formatSmsReport', () => {
		expect(formatSmsReport(parseSmsReport(sample, now).value as never)).toBe(sample);
	});

	it('memberi galat per bagian dan tetap mengisi bagian yang benar', () => {
		const result = parseSmsReport('PANDU HAMBATAN | LONGSOR | -8.1,113.1 | 31/02 10:00', now);
		expect(result.ok).toBe(false);
		expect(Object.keys(result.errors).sort()).toEqual(['kind', 'time']);
		expect(result.value.lat).toBe(-8.1);
	});

	it('menganggap tanggal di masa depan sebagai tahun lalu', () => {
		const result = parseSmsReport(sample.replace('13/12', '30/12'), now);
		expect(result.value.capturedAt?.startsWith('2025-12-30')).toBe(true);
	});

	it('menolak teks sembarang', () => {
		expect(Object.keys(parseSmsReport('halo', now).errors)).toHaveLength(4);
	});
});
