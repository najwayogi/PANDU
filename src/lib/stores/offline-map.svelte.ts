/**
 * SIMULASI unduhan peta offline: hanya menyimpan tanggal, belum ada tile yang tersimpan.
 * TODO(tahap 4 / backend): unduh berkas PMTiles ke Cache Storage atau OPFS.
 */
import { ageMinutes } from '#lib/utils/time.ts';
import { readStorage, removeStorage, writeStorage } from '#lib/utils/storage.ts';

const KEY = 'pandu.peta-offline';
/** Asumsi: peta lebih tua dari ini ditandai kedaluwarsa. */
export const MAP_MAX_AGE_DAYS = 30;

const isString = (v: unknown): v is string => typeof v === 'string';

class OfflineMap {
	downloadedAt = $state(readStorage(KEY, '', isString));
	/** 0–1 saat mengunduh, null bila tidak. */
	progress = $state<number | null>(null);
	#timer: ReturnType<typeof setInterval> | undefined;

	isExpired(now: number) {
		return !!this.downloadedAt && !(ageMinutes(this.downloadedAt, now) <= MAP_MAX_AGE_DAYS * 1440);
	}

	download() {
		if (this.progress !== null || !navigator.onLine) return;
		this.progress = 0;
		this.#timer = setInterval(() => {
			// Sambungan putus di tengah jalan: batalkan, jangan anggap selesai.
			if (!navigator.onLine) return this.cancel();
			this.progress = Math.min(1, (this.progress ?? 0) + 0.08);
			if (this.progress === 1) {
				this.cancel();
				this.downloadedAt = new Date().toISOString();
				writeStorage(KEY, this.downloadedAt);
			}
		}, 200);
	}

	cancel() {
		clearInterval(this.#timer);
		this.progress = null;
	}

	remove() {
		this.cancel();
		this.downloadedAt = '';
		removeStorage(KEY);
	}
}

export const offlineMap = new OfflineMap();
