/** Aturan pengiriman antrean offline. Tidak ada catatan yang hilang diam-diam. */
import {
	ApiError,
	type ApiErrorCode,
	type LocationState,
	type NewEvacuationEvent,
	type NewPoint,
	type NewPointProposal,
	type PointPatch
} from '#lib/api/types.ts';

export type QueuedAction =
	| { kind: 'tambah'; point: NewPoint }
	| { kind: 'usul'; proposal: NewPointProposal }
	| { kind: 'ubah'; pointId: string; patch: PointPatch; ifVersion: number }
	| { kind: 'evakuasi'; event: NewEvacuationEvent }
	| { kind: 'status'; locationId: string; status: LocationState; capturedAt: string }
	| { kind: 'terima'; target: 'penugasan' | 'instruksi'; targetId: string };

export interface QueueItem {
	id: string;
	/** Nama pengguna pembuat; tidak dikirim atas nama orang lain. */
	owner: string;
	createdAt: string;
	action: QueuedAction;
	/** Terisi bila server menolak; menunggu pengguna membuangnya. */
	error?: { code: ApiErrorCode; message: string };
}

export interface FlushResult {
	sent: string[];
	failed: QueueItem[];
}

/** Galat yang layak dicoba lagi nanti; urutan antrean dipertahankan. */
const retry: ApiErrorCode[] = ['network', 'server', 'rate-limited', 'session-expired'];

export async function flushQueue(
	items: QueueItem[],
	send: (action: QueuedAction) => Promise<unknown>
): Promise<FlushResult> {
	const result: FlushResult = { sent: [], failed: [] };
	const waiting = items.filter((item) => !item.error);
	for (const item of waiting.sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
		try {
			await send(item.action);
			result.sent.push(item.id);
		} catch (error) {
			const code = error instanceof ApiError ? error.code : 'network';
			if (retry.includes(code)) break;
			result.failed.push({ ...item, error: { code, message: (error as ApiError).message } });
		}
	}
	return result;
}

/** Judul singkat untuk daftar "Gagal dikirim". */
export function describeAction(action: QueuedAction): string {
	switch (action.kind) {
		case 'tambah':
			return `Titik baru: ${action.point.name}`;
		case 'evakuasi':
			return `Catatan evakuasi ${action.event.delta > 0 ? '+' : ''}${action.event.delta}`;
		case 'status':
			return 'Status lokasi';
		case 'terima':
			return action.target === 'penugasan' ? 'Terima penugasan' : 'Konfirmasi instruksi';
		default:
			return 'Perubahan titik';
	}
}

export function describeResult({ sent, failed }: FlushResult): string {
	const conflicts = failed.filter((item) => item.error?.code === 'conflict').length;
	return [
		sent.length && `${sent.length} terkirim`,
		conflicts && `${conflicts} konflik`,
		failed.length - conflicts && `${failed.length - conflicts} gagal`
	]
		.filter(Boolean)
		.join(', ');
}
