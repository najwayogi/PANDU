/**
 * Data dashboard selain titik (titik ada di stores/titik). Hanya diimpor rute operator.
 * TODO(Tahap 5): pakai since/ETag dan SSE; sekarang diambil utuh tiap penyegaran.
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
	type OperatorSettings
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
		try {
			const [accounts, events, statuses, assignments, instructions, settings] = await Promise.all([
				listAccounts(),
				listEvacuationEvents(),
				listLocationStatuses(),
				listAssignments(),
				listInstructions(),
				getSettings()
			]);
			if (generation !== this.#generation) return;
			this.accounts = accounts;
			this.events = events.items;
			this.statuses = statuses.items;
			this.assignments = assignments.items;
			this.instructions = instructions.items;
			this.settings = settings;
			this.loaded = true;
			this.error = '';
		} catch (error) {
			this.error = error instanceof ApiError ? error.message : 'Gagal memuat data dashboard.';
		}
	}

	forget() {
		this.#generation++;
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
