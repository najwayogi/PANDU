import type { VolcanoStatus } from '#lib/api/types.ts';
import { formatDateTime } from './time.ts';

/** Bagian wajib setiap pesan. Ditambahkan otomatis dan tidak bisa disunting. */
export function messageFooter(status: VolcanoStatus, stale: boolean): string {
	return [
		`Status resmi: Level ${status.level} (${status.name})`,
		`Diperbarui ${formatDateTime(status.updatedAt)} (sumber: MAGMA Indonesia, PVMBG)`,
		...(stale ? ['Data status ini mungkin sudah tidak terbaru. Periksa MAGMA.'] : []),
		'Pesan ini bukan peringatan resmi PVMBG.'
	].join('\n');
}

/** Ganti penanda [..] yang diketahui; sisanya dibiarkan agar terlihat perlu diisi. */
export function fillPlaceholders(body: string, values: Record<string, string | undefined>): string {
	return body.replace(/\[([^\]]+)\]/g, (match, key: string) => values[key] ?? match);
}
