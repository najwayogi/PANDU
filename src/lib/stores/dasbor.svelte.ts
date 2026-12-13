/**
 * Data dashboard selain titik (titik ada di stores/titik). Hanya diimpor rute operator.
 * Daftar yang sering berubah memakai ETag: tidak berubah = tidak diganti.
 */
import {
	getSettings,
	listAccounts,
	listAssignments,
	listEvacuationEvents,
	listInstructions,
	listLocationStatuses
} from '#lib/api/client.ts';
import {
	ApiError,
	type Assignment,
	type EvacuationEvent,
	type Instruction,
	type LocationStatus,
	type MapPoint,
	type OfficerAccount,
	type OperatorSettings,
	type SyncQuery,
	type SyncResult
} from '#lib/api/types.ts';
import type { FieldData } from '#lib/utils/dasbor.ts';

class Dashboard {
	accounts = $state.raw<OfficerAccount[]>([]);
	events = $state.raw<EvacuationEvent[]>([]);
	statuses = $state.raw<LocationStatus[]>([]);
	assignments = $state.raw<Assignment[]>([]);
	instructions = $state.raw<Instruction[]>([]);
	settings = $state.raw<OperatorSettings | null>(null);
	loaded = $state(false);
	error = $state('');
	#loading: Promise<void> | null = null;
	#generation = 0;
	#etags: Record<string, string> = {};

	/** `undefined` = tidak berubah sejak pengambilan terakhir. */
	async #pull<T>(
		key: string,
		list: (query: SyncQuery) => Promise<SyncResult<T>>,
		etags: Record<string, string>
	) {
		const result = await list({ etag: etags[key] });
		if (result.notModified) return undefined;
		// Baru dipakai setelah semua daftar berhasil disimpan.
		etags[key] = result.etag;
		return result.items;
	}

	name(userId: string): string {
		return this.accounts.find((account) => account.userId === userId)?.name ?? userId;
	}

	/** Masukan util dashboard. Field $state tidak ikut tersalin oleh `{...dasbor}`. */
	fieldData(points: MapPoint[]): FieldData {
		const { events, statuses, assignments, instructions } = this;
		return { points, events, statuses, assignments, instructions };
	}

	/** Panggilan bersamaan digabung. */
	load(): Promise<void> {
		this.#loading ??= this.#run().finally(() => (this.#loading = null));
		return this.#loading;
	}

	/** Setelah menulis: pastikan hasil terbaru, bukan pengambilan yang sudah berjalan. */
	async refresh() {
		await this.#loading;
		await this.load();
	}

	async #run() {
		const generation = this.#generation;
		const etags = { ...this.#etags };
		try {
			const [accounts, events, statuses, assignments, instructions, settings] = await Promise.all([
				listAccounts(),
				this.#pull('events', listEvacuationEvents, etags),
				this.#pull('statuses', listLocationStatuses, etags),
				this.#pull('assignments', listAssignments, etags),
				this.#pull('instructions', listInstructions, etags),
				getSettings()
			]);
			if (generation !== this.#generation) return;
			this.#etags = etags;
			this.accounts = accounts;
			this.events = events ?? this.events;
			this.statuses = statuses ?? this.statuses;
			this.assignments = assignments ?? this.assignments;
			this.instructions = instructions ?? this.instructions;
			this.settings = settings;
			this.loaded = true;
			this.error = '';
		} catch (error) {
			this.error = error instanceof ApiError ? error.message : 'Gagal memuat data dashboard.';
		}
	}

	forget() {
		this.#generation++;
		this.#etags = {};
		this.accounts = [];
		this.events = [];
		this.statuses = [];
		this.assignments = [];
		this.instructions = [];
		this.settings = null;
		this.loaded = false;
		this.error = '';
	}
}

export const dasbor = new Dashboard();
