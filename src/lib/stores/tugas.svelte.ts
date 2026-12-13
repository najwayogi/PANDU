/**
 * Data tab Tugas dan kotak instruksi petugas. Angka = catatan server ditambah antrean di
 * perangkat, dihitung dengan util yang sama dengan dashboard. Aksi tulis lewat antrean titik.
 */
import {
	ackAssignment,
	ackInstruction,
	listAssignments,
	listEvacuationEvents,
	listInstructions,
	listLocationStatuses,
	sendHeartbeat
} from '#lib/api/client.ts';
import {
	ApiError,
	type Assignment,
	type EvacuationEvent,
	type Instruction,
	type LocationState,
	type LocationStatus,
	type SyncQuery,
	type SyncResult
} from '#lib/api/types.ts';
import type { QueuedAction } from '#lib/utils/antrean.ts';
import { readStorage, removeStorage, writeStorage } from '#lib/utils/storage.ts';
import { session } from './session.svelte.ts';
import { titik } from './titik.svelte.ts';

interface Cache {
	owner: string;
	assignments: Assignment[];
	instructions: Instruction[];
	events: EvacuationEvent[];
	statuses: LocationStatus[];
	lastSyncAt?: string;
}

const KEY = 'pandu.tugas';
const empty = (owner = ''): Cache => ({
	owner,
	assignments: [],
	instructions: [],
	events: [],
	statuses: []
});
const isCache = (v: unknown): v is Cache =>
	typeof v === 'object' && v !== null && Array.isArray((v as Cache).assignments);

class Tugas {
	#data = $state.raw<Cache>(readStorage(KEY, empty(), isCache));
	error = $state('');
	loaded = $state(false);
	#loading: Promise<void> | null = null;
	#etags: Record<string, string> = {};
	#generation = 0;
	/** Bertambah setiap ada balasan kiriman; daftar yang sedang diambil jadi usang. */
	#writes = 0;

	/** Cache milik akun lain tidak ditampilkan. */
	#mine = $derived(
		this.#data.owner === session.current?.username ? this.#data : empty()
	);
	#queued = $derived(titik.mine.filter((item) => !item.error).map((item) => item.action));

	lastSyncAt = $derived(this.#mine.lastSyncAt);

	assignments = $derived.by(() => {
		const accepted = this.#accepted('penugasan');
		return this.#mine.assignments.map((item) =>
			accepted.has(item.id) ? { ...item, state: 'diterima' as const } : item
		);
	});
	instructions = $derived.by(() => {
		const accepted = this.#accepted('instruksi');
		return this.#mine.instructions
			.map((item) =>
				accepted.has(item.id) ? { ...item, state: 'diterima' as const } : item
			)
			.sort((a, b) => b.sentAt.localeCompare(a.sentAt));
	});
	locationIds = $derived(new Set(this.assignments.flatMap((item) => item.locationIds)));
	events = $derived.by(() => {
		const pending = this.#queued.flatMap((action) =>
			action.kind === 'evakuasi'
				? [{ ...action.event, byUserId: this.#userId(), syncState: 'pending' as const }]
				: []
		);
		return [...this.#mine.events, ...pending] as EvacuationEvent[];
	});
	statuses = $derived.by(() => {
		const map = new Map(
			this.#mine.statuses.map((item) => [item.locationId, { ...item, pending: false }])
		);
		for (const action of this.#queued) {
			if (action.kind !== 'status') continue;
			map.set(action.locationId, {
				locationId: action.locationId,
				status: action.status,
				updatedBy: session.current?.displayName ?? '',
				updatedAt: action.capturedAt,
				pending: true
			});
		}
		return map;
	});

	#userId() {
		return session.current?.username.toLowerCase() ?? '';
	}

	#accepted(target: 'penugasan' | 'instruksi') {
		return new Set(
			this.#queued.flatMap((action) =>
				action.kind === 'terima' && action.target === target ? [action.targetId] : []
			)
		);
	}

	/** Balasan server untuk catatan yang baru terkirim. */
	receive(action: QueuedAction, result: unknown) {
		const data = this.#mine;
		if (!data.owner) return;
		this.#writes++;
		if (action.kind === 'terima') {
			const key = action.target === 'penugasan' ? 'assignments' : 'instructions';
			this.#save({
				...data,
				[key]: data[key].map((item) =>
					item.id === action.targetId ? { ...item, state: 'diterima' } : item
				)
			});
			delete this.#etags[key];
		} else if (action.kind === 'evakuasi') {
			const event = result as EvacuationEvent;
			this.#save({ ...data, events: [...data.events.filter((e) => e.id !== event.id), event] });
		} else if (action.kind === 'status') {
			const status = result as LocationStatus;
			this.#save({
				...data,
				statuses: [
					...data.statuses.filter((s) => s.locationId !== status.locationId),
					status
				]
			});
		}
	}

	record(locationId: string, delta: number) {
		const id = crypto.randomUUID();
		const event = { id, locationId, delta, capturedAt: new Date().toISOString() };
		return titik.enqueue(id, { kind: 'evakuasi', event });
	}

	setStatus(locationId: string, status: LocationState) {
		const capturedAt = new Date().toISOString();
		return titik.enqueue(`status-${locationId}`, {
			kind: 'status',
			locationId,
			status,
			capturedAt
		});
	}

	accept(target: 'penugasan' | 'instruksi', targetId: string) {
		return titik.enqueue(`terima-${targetId}`, { kind: 'terima', target, targetId });
	}

	/** Tandai sudah dibaca. Sekadar upaya: bila offline, dicoba lagi saat dibuka berikutnya. */
	async markRead(target: 'penugasan' | 'instruksi') {
		const key = target === 'penugasan' ? 'assignments' : 'instructions';
		const ack = target === 'penugasan' ? ackAssignment : ackInstruction;
		const unread = this[key].filter((item) => item.state === 'terkirim');
		for (const item of unread) {
			try {
				await ack(item.id, 'terbaca');
			} catch {
				return;
			}
			const data = this.#mine;
			if (!data.owner) return;
			this.#save({
				...data,
				[key]: data[key].map((other) =>
					other.id === item.id ? { ...other, state: 'terbaca' } : other
				)
			});
			delete this.#etags[key];
		}
	}

	/** Kirim antrean, beri tanda hadir, lalu ambil perubahan. */
	sync(): Promise<void> {
		this.#loading ??= this.#run().finally(() => (this.#loading = null));
		return this.#loading;
	}

	async #run() {
		const owner = session.current?.username;
		if (!owner) return;
		const generation = this.#generation;
		if (this.#data.owner !== owner) {
			this.#data = empty(owner);
			this.#etags = {};
		}
		await (titik.role === 'petugas' ? titik.sync() : titik.open('petugas'));
		try {
			await sendHeartbeat();
			let writes: number;
			let assignments, instructions, events, statuses;
			let etags: Record<string, string>;
			do {
				writes = this.#writes;
				etags = { ...this.#etags };
				[assignments, instructions, events, statuses] = await Promise.all([
					this.#pull('assignments', listAssignments, etags),
					this.#pull('instructions', listInstructions, etags),
					this.#pull('events', listEvacuationEvents, etags),
					this.#pull('statuses', listLocationStatuses, etags)
				]);
				if (generation !== this.#generation) return;
				// Ada kiriman yang selesai di tengah pengambilan: ambil ulang secara utuh.
				if (writes !== this.#writes) this.#etags = {};
			} while (writes !== this.#writes);
			this.#etags = etags;
			this.#save({
				owner,
				assignments: assignments ?? this.#data.assignments,
				instructions: instructions ?? this.#data.instructions,
				events: events ?? this.#data.events,
				statuses: statuses ?? this.#data.statuses,
				lastSyncAt: new Date().toISOString()
			});
			this.loaded = true;
			this.error = '';
		} catch (error) {
			if (error instanceof ApiError && error.code === 'session-expired') session.expire();
			this.error = error instanceof ApiError ? error.message : 'Gagal memuat tugas.';
		}
	}

	/** Daftar utuh dengan ETag; `undefined` = tidak berubah. */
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

	#save(data: Cache) {
		this.#data = data;
		writeStorage(KEY, data);
	}

	forget() {
		this.#generation++;
		this.#etags = {};
		this.#data = empty();
		this.loaded = false;
		this.error = '';
		removeStorage(KEY);
	}
}

export const tugas = new Tugas();
titik.onSent = (action, result) => tugas.receive(action, result);
