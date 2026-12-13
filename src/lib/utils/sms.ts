/**
 * Format SMS laporan hambatan:
 * `PANDU HAMBATAN | JALAN-PUTUS | -8.12345,113.12345 | 13/12 14:05 | catatan singkat`
 * Waktu selalu WIB (UTC+7).
 */
import type { HambatanKind, LatLng } from '#lib/api/types.ts';
import { NOTE_MAX } from './titik.ts';

const HEADER = 'PANDU HAMBATAN';
const WIB = 7 * 3_600_000;
const kinds: HambatanKind[] = [
	'jalan_putus',
	'jembatan_rusak',
	'lahar_melintas',
	'jalan_tertutup',
	'lainnya'
];
const code = (kind: HambatanKind) => kind.toUpperCase().replace('_', '-');
const pad = (n: number) => String(n).padStart(2, '0');

export interface SmsReport extends LatLng {
	hambatanKind: HambatanKind;
	capturedAt: string;
	note?: string;
}

export interface SmsParseResult {
	/** Bagian yang berhasil dibaca, untuk pratinjau. */
	value: Partial<SmsReport>;
	errors: Partial<Record<'header' | 'kind' | 'location' | 'time' | 'note', string>>;
	ok: boolean;
}

export function formatSmsReport(report: SmsReport): string {
	const wib = new Date(Date.parse(report.capturedAt) + WIB);
	const time = `${pad(wib.getUTCDate())}/${pad(wib.getUTCMonth() + 1)} ${pad(wib.getUTCHours())}:${pad(wib.getUTCMinutes())}`;
	const note = (report.note ?? '').replace(/[|\r\n]+/g, ' ').trim().slice(0, NOTE_MAX);
	return [HEADER, code(report.hambatanKind), `${report.lat.toFixed(5)},${report.lng.toFixed(5)}`, time, note]
		.filter((part, i) => i < 4 || part)
		.join(' | ');
}

/** SMS tidak memuat tahun: pakai tahun ini, atau tahun lalu bila hasilnya di masa depan. */
function parseTime(text: string, now: Date): string | undefined {
	const match = /^(\d{1,2})\/(\d{1,2})\s+(\d{1,2})[:.](\d{2})$/.exec(text);
	if (!match) return undefined;
	const [day, month, hour, minute] = match.slice(1).map(Number);
	const thisYear = new Date(now.getTime() + WIB).getUTCFullYear();
	for (const year of [thisYear, thisYear - 1]) {
		const wib = new Date(Date.UTC(year, month - 1, day, hour, minute));
		const valid = wib.getUTCMonth() === month - 1 && wib.getUTCDate() === day && hour < 24 && minute < 60;
		const time = wib.getTime() - WIB;
		if (valid && time <= now.getTime() + 3_600_000) return new Date(time).toISOString();
	}
	return undefined;
}

export function parseSmsReport(text: string, now = new Date()): SmsParseResult {
	const [header = '', kind = '', location = '', time = '', ...rest] = text
		.trim()
		.split('|')
		.map((part) => part.trim());
	const value: SmsParseResult['value'] = {};
	const errors: SmsParseResult['errors'] = {};

	if (header.toUpperCase().replace(/\s+/g, ' ') !== HEADER) {
		errors.header = `SMS harus diawali "${HEADER}".`;
	}

	const wanted = kind.toUpperCase().replace(/[\s_]+/g, '-');
	value.hambatanKind = kinds.find((item) => code(item) === wanted);
	if (!value.hambatanKind) errors.kind = 'Jenis hambatan tidak dikenal.';

	const point = /^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/.exec(location);
	const lat = Number(point?.[1]);
	const lng = Number(point?.[2]);
	if (point && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) Object.assign(value, { lat, lng });
	else errors.location = 'Koordinat harus "lintang,bujur", contoh -8.12345,113.12345.';

	value.capturedAt = parseTime(time, now);
	if (!value.capturedAt) errors.time = 'Waktu harus "tanggal/bulan jam:menit", contoh 13/12 14:05.';

	const note = rest.join(' ').trim();
	if (note.length > NOTE_MAX) errors.note = `Catatan maksimal ${NOTE_MAX} karakter.`;
	else if (note) value.note = note;

	return { value, errors, ok: Object.keys(errors).length === 0 };
}
