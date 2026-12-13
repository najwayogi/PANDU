/** Aturan laporan hambatan warga: validasi, batas laju, pengiriman antrean, tautan SMS. */
import { ApiError, type CitizenReport, type NewCitizenReport, type ReportReceipt } from '#lib/api/types.ts';
import { hambatanLabels, inBbox, NOTE_MAX, type Bbox } from './titik.ts';

export const RATE_MAX = 5;
export const RATE_WINDOW_MINUTES = 60;

export function validateReport(
	report: Partial<Pick<CitizenReport, 'hambatanKind' | 'lat' | 'lng' | 'note'>>,
	box: Bbox
): string {
	if (!report.hambatanKind || !Object.hasOwn(hambatanLabels, report.hambatanKind)) {
		return 'Pilih jenis hambatan.';
	}
	const { lat, lng } = report;
	if (lat === undefined || lng === undefined) return 'Tentukan lokasi hambatan.';
	if (!inBbox({ lat, lng }, box)) {
		return 'Lokasi di luar wilayah Semeru. Pilih desa atau geser penanda di peta.';
	}
	if ((report.note?.length ?? 0) > NOTE_MAX) return `Catatan maksimal ${NOTE_MAX} karakter.`;
	return '';
}

/**
 * Batas laju di perangkat (mudah diakali; backend WAJIB punya pembatasan sendiri).
 * Mengembalikan menit tunggu, atau 0 bila boleh melapor.
 */
export function rateLimitMinutes(times: string[], now = Date.now()): number {
	const window = RATE_WINDOW_MINUTES * 60_000;
	const recent = times
		.map((time) => Date.parse(time))
		.filter((time) => time > now - window && time <= now)
		.sort((a, b) => a - b);
	if (recent.length < RATE_MAX) return 0;
	return Math.ceil((recent[recent.length - RATE_MAX] + window - now) / 60_000);
}

/**
 * Kirim laporan yang masih menunggu sinyal, terlama dulu. Berhenti pada galat sambungan agar
 * sisanya dicoba lagi; laporan yang ditolak server ditandai `ditolak`.
 */
export async function sendReports(
	reports: CitizenReport[],
	submit: (report: NewCitizenReport) => Promise<ReportReceipt>,
	verify: () => Promise<string | undefined>,
	save: (report: CitizenReport) => Promise<unknown>
): Promise<void> {
	const waiting = reports
		.filter((report) => report.state === 'menunggu_sinyal')
		.sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
	for (const report of waiting) {
		const { localId, hambatanKind, lat, lng, note, capturedAt } = report;
		try {
			// Verifikasi dilakukan saat pengiriman, bukan saat laporan dibuat.
			const humanToken = await verify();
			const receipt = await submit({
				localId,
				hambatanKind,
				lat,
				lng,
				note,
				capturedAt,
				humanToken
			});
			await save({ ...report, state: receipt.state, expiresAt: receipt.expiresAt });
		} catch (error) {
			if (!(error instanceof ApiError) || error.code !== 'invalid-input') return;
			await save({ ...report, state: 'ditolak' });
		}
	}
}

/**
 * Tautan `sms:`. iOS memakai `&body=`, Android dan lainnya `?body=`.
 * Mengembalikan string kosong bila nomor belum diisi atau tidak sah.
 */
export function smsLink(number: string, body: string, userAgent: string): string {
	const target = number.replace(/[\s-]/g, '');
	if (!/^\+?\d{3,15}$/.test(target)) return '';
	const separator = /iPad|iPhone|iPod|Macintosh/.test(userAgent) ? '&' : '?';
	return `sms:${target}${separator}body=${encodeURIComponent(body)}`;
}
