import { describe, expect, it } from 'vitest';
import { ApiError, type CitizenReport } from '#lib/api/types.ts';
import { rateLimitMinutes, sendReports, smsLink, validateReport } from './lapor.ts';
import { parseBbox } from './titik.ts';

const box = parseBbox('112.75,-8.40,113.25,-7.95');
const report = (localId: string): CitizenReport => ({
	localId,
	hambatanKind: 'jalan_putus',
	lat: -8.2,
	lng: 113,
	capturedAt: '2026-12-13T07:00:00.000Z',
	state: 'menunggu_sinyal'
});

describe('laporan warga', () => {
	it('memvalidasi jenis, lokasi, dan catatan', () => {
		expect(validateReport(report('a'), box)).toBe('');
		expect(validateReport({ lat: -8.2, lng: 113 }, box)).toContain('jenis');
		expect(validateReport({ ...report('a'), lat: -6 }, box)).toContain('luar wilayah');
		expect(validateReport({ ...report('a'), note: 'x'.repeat(141) }, box)).toContain('140');
	});

	it('membatasi 5 laporan per jam', () => {
		const now = Date.parse('2026-12-13T08:00:00.000Z');
		const at = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();
		expect(rateLimitMinutes([at(1), at(2), at(3), at(4)], now)).toBe(0);
		expect(rateLimitMinutes([at(1), at(2), at(3), at(4), at(50)], now)).toBe(10);
		expect(rateLimitMinutes([at(1), at(2), at(3), at(4), at(61)], now)).toBe(0);
	});

	it('menandai penolakan dan berhenti saat sambungan putus', async () => {
		const saved: string[] = [];
		await sendReports(
			[report('tolak'), report('putus'), report('sisa')],
			async ({ localId }) => {
				if (localId === 'tolak') throw new ApiError('invalid-input', 'x');
				throw new ApiError('network', 'x');
			},
			async () => undefined,
			async (item) => saved.push(`${item.localId}:${item.state}`)
		);
		// Urutan waktu sama, jadi mengikuti urutan masukan.
		expect(saved).toEqual(['tolak:ditolak']);
	});

	it('membuat tautan SMS untuk Android dan iOS', () => {
		expect(smsLink('+62 800-000', 'a b', 'Android')).toBe('sms:+62800000?body=a%20b');
		expect(smsLink('0800000', 'a|b', 'iPhone')).toBe('sms:0800000&body=a%7Cb');
		expect(smsLink('', 'a', 'Android')).toBe('');
		expect(smsLink('[nomor]', 'a', 'Android')).toBe('');
	});
});
