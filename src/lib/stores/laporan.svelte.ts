/**
 * Antrean laporan hambatan warga di IndexedDB. Dikirim saat aplikasi dibuka, saat tersambung,
 * dan berkala selama terbuka (tidak bergantung pada Background Sync).
 */
import { listMyReports, submitCitizenReport } from '#lib/api/client.ts';
import { config } from '#lib/api/config.ts';
import type { CitizenReport } from '#lib/api/types.ts';
import { idbAll, idbPut } from '#lib/utils/idb.ts';
import { rateLimitMinutes, sendReports, validateReport } from '#lib/utils/lapor.ts';
import { verifyHuman } from '#lib/utils/verify-human.ts';

type Stored = CitizenReport & { id: string };
export type ReportDraft = Pick<CitizenReport, 'hambatanKind' | 'lat' | 'lng' | 'note'>;

const save = (report: CitizenReport) => idbPut({ ...report, id: report.localId } as Stored, 'laporan');

class ReportStore {
	/** Terbaru dulu. */
	items = $state<CitizenReport[]>([]);
	unsent = $derived(this.items.filter((item) => item.state === 'menunggu_sinyal').length);
	#running: Promise<void> | null = null;

	async load() {
		try {
			const stored = await idbAll<Stored>('laporan');
			this.items = stored
				.map(({ id: _, ...report }) => report)
				.sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
		} catch {
			// Penyimpanan perangkat tidak tersedia (mis. mode privat tertentu).
		}
	}

	/** Simpan ke antrean lalu coba kirim. Galat dilempar dengan pesan siap tampil. */
	async add(draft: ReportDraft): Promise<CitizenReport> {
		const note = draft.note?.trim() || undefined;
		const problem = validateReport({ ...draft, note }, config.areaBbox);
		if (problem) throw new Error(problem);
		await this.load();
		const wait = rateLimitMinutes(this.items.map((item) => item.capturedAt));
		if (wait) {
			throw new Error(
				`Terlalu banyak laporan. Coba lagi dalam ${wait} menit, atau beri tahu petugas.`
			);
		}
		const report: CitizenReport = {
			...draft,
			note,
			localId: `lapor-${crypto.randomUUID()}`,
			capturedAt: new Date().toISOString(),
			state: 'menunggu_sinyal'
		};
		try {
			await save(report);
		} catch {
			throw new Error('Laporan tidak bisa disimpan di perangkat ini. Kirim lewat SMS.');
		}
		await this.load();
		void this.sync();
		return report;
	}

	sync(): Promise<void> {
		this.#running ??= this.#run().finally(() => (this.#running = null));
		return this.#running;
	}

	async #run() {
		await this.load();
		if (!this.items.length || !navigator.onLine) return;
		await sendReports(this.items, submitCitizenReport, verifyHuman, save);
		await this.load();
		await this.#refreshStates();
	}

	/** Tanya keputusan operator untuk laporan yang sudah terkirim. */
	async #refreshStates() {
		const sent = this.items.filter((item) => item.state === 'terkirim');
		if (!sent.length) return;
		try {
			const receipts = await listMyReports(sent.map((item) => item.localId));
			for (const receipt of receipts) {
				const item = sent.find((entry) => entry.localId === receipt.localId);
				if (!item || item.state === receipt.state) continue;
				await save({ ...$state.snapshot(item), ...receipt });
			}
			await this.load();
		} catch {
			// Status lama tetap tampil; dicoba lagi pada putaran berikutnya.
		}
	}

	/** Dipanggil layout warga; mengembalikan fungsi pembersih. */
	start(): () => void {
		const run = () => {
			if (document.visibilityState === 'visible') void this.sync();
		};
		run();
		const timer = setInterval(run, 30_000);
		addEventListener('online', run);
		document.addEventListener('visibilitychange', run);
		return () => {
			clearInterval(timer);
			removeEventListener('online', run);
			document.removeEventListener('visibilitychange', run);
		};
	}
}

export const laporan = new ReportStore();
