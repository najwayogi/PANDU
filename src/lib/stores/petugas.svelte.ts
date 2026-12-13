/**
 * Data area petugas. Perubahan masuk antrean di perangkat dulu, lalu dikirim saat ada jaringan.
 * Log evakuasi bersifat append-only: koreksi adalah entri baru, jadi catatan antarpetugas
 * dijumlahkan dan tidak saling menimpa.
 * TODO(backend): ganti penarikan berkala dengan push/SSE bila tersedia.
 */
import {
	addEvacuationEntry,
	addEvacuationLocation,
	listEvacuationEntries,
	listEvacuationLocations,
	listFacilities,
	listMessageTemplates,
	listPosts,
	savePost,
	setEstimatedTotal,
	updateFacilityStatus
} from '#lib/api/client.ts';
import {
	ApiError,
	type EvacuationLocation,
	type EvacuationLogEntry,
	type EvacuationPost,
	type PostChanges,
	type KrbZone,
	type NewEvacuationLocation,
	type FacilityCheck,
	type FacilityStatus,
	type MessageTemplate
} from '#lib/api/types.ts';
import { readStorage, removeStorage, writeStorage } from '#lib/utils/storage.ts';
import { session } from './session.svelte.ts';

export const MAX_COUNT = 100_000;

type QueuedEntry = EvacuationLogEntry & { username: string };
type QueuedLocation = NewEvacuationLocation & { username: string };
interface QueuedPost {
	id: string;
	changes: PostChanges;
	changedAt: string;
	username: string;
	officer: string;
}
interface QueuedFacility {
	id: string;
	status: FacilityStatus;
	changedAt: string;
	username: string;
	officer: string;
}
interface Cache {
	locations: EvacuationLocation[];
	entries: EvacuationLogEntry[];
	facilities: FacilityCheck[];
	templates: MessageTemplate[];
	posts?: EvacuationPost[];
}

const CACHE = 'pandu.petugas.cache';
const ENTRY_QUEUE = 'pandu.petugas.antrean-evakuasi';
const LOCATION_QUEUE = 'pandu.petugas.antrean-desa';
const POST_QUEUE = 'pandu.petugas.antrean-pos';
const FACILITY_QUEUE = 'pandu.petugas.antrean-lokasi';

const isCache = (v: unknown): v is Cache | null => {
	const c = v as Partial<Cache> | null;
	return (
		!!c && [c.locations, c.entries, c.facilities, c.templates].every((list) => Array.isArray(list))
	);
};
const isList = <T>(v: unknown): v is T[] => Array.isArray(v);

class PetugasData {
	#cache = readStorage<Cache | null>(CACHE, null, isCache);

	#locations = $state<EvacuationLocation[]>(this.#cache?.locations ?? []);
	#locationQueue = $state<QueuedLocation[]>(
		readStorage(LOCATION_QUEUE, [], isList<QueuedLocation>)
	);
	templates = $state<MessageTemplate[]>(this.#cache?.templates ?? []);
	#entries = $state<EvacuationLogEntry[]>(this.#cache?.entries ?? []);
	#facilities = $state<FacilityCheck[]>(this.#cache?.facilities ?? []);
	#entryQueue = $state<QueuedEntry[]>(readStorage(ENTRY_QUEUE, [], isList<QueuedEntry>));
	#facilityQueue = $state<QueuedFacility[]>(
		readStorage(FACILITY_QUEUE, [], isList<QueuedFacility>)
	);

	#posts = $state<EvacuationPost[]>(this.#cache?.posts ?? []);
	#postQueue = $state<QueuedPost[]>(readStorage(POST_QUEUE, [], isList<QueuedPost>));

	loading = $state(false);
	loaded = $state(!!this.#cache);
	error = $state('');
	#flushing = false;
	#again = false;

	/** Desa dari server ditambah antrean milik petugas yang sedang masuk. */
	locations = $derived<EvacuationLocation[]>([
		...this.#locations.map((item) => ({ ...item, syncStatus: 'synced' as const })),
		...this.#locationQueue
			.filter(
				(item) =>
					item.username === session.current?.username &&
					!this.#locations.some((saved) => saved.id === item.id)
			)
			.map((item) => ({ ...item, syncStatus: 'pending' as const }))
	]);

	/** Pos pengungsian, termasuk perubahan yang masih antre, diurutkan menurut nama. */
	posts = $derived.by(() => {
		const list = new Map<string, EvacuationPost>(
			this.#posts.map((post) => [post.id, { ...post, syncStatus: 'synced' }])
		);
		for (const item of this.#postQueue) {
			if (item.username !== session.current?.username) continue;
			list.set(item.id, {
				...(list.get(item.id) ?? { id: item.id, name: '', occupancy: 0 }),
				...item.changes,
				updatedAt: item.changedAt,
				updatedBy: item.officer,
				syncStatus: 'pending'
			});
		}
		return [...list.values()].sort((a, b) => a.name.localeCompare(b.name, 'id'));
	});

	/** Entri dari server ditambah yang masih antre di perangkat. */
	entries = $derived<EvacuationLogEntry[]>([...this.#entries, ...this.#entryQueue]);

	facilities = $derived<FacilityCheck[]>(
		this.#facilities.map((facility) => {
			const queued = this.#facilityQueue.find((item) => item.id === facility.id);
			return queued
				? {
						...facility,
						status: queued.status,
						updatedAt: queued.changedAt,
						updatedBy: queued.officer,
						syncStatus: 'pending'
					}
				: { ...facility, syncStatus: 'synced' };
		})
	);

	pending = $derived(
		this.#locationQueue.length + this.#entryQueue.length + this.#facilityQueue.length +
			this.#postQueue.length
	);

	/** Lokasi rawan diurutkan: KRB III, lalu II, lalu I. */
	ranked = $derived(
		[...this.locations].sort((a, b) => b.krb - a.krb || a.name.localeCompare(b.name, 'id'))
	);

	/** Jumlah yang sudah dievakuasi. */
	count(locationId: string): number {
		return this.#sum(locationId, undefined);
	}

	/** Warga tambahan di luar perkiraan awal. */
	extra(locationId: string): number {
		return this.#sum(locationId, 'tambahan-warga');
	}

	/** Perkiraan awal ditambah warga tambahan. */
	total(location: EvacuationLocation): number {
		return location.estimatedTotal + this.extra(location.id);
	}

	#sum(locationId: string, kind: EvacuationLogEntry['kind']): number {
		const sum = this.entries
			.filter((entry) => entry.locationId === locationId && entry.kind === kind)
			.reduce((total, entry) => total + entry.delta, 0);
		return Math.max(0, sum);
	}

	lastEntry(locationId: string): EvacuationLogEntry | undefined {
		return this.entries
			.filter((entry) => entry.locationId === locationId)
			.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
	}

	async sync() {
		await this.#flush();
		await this.#load();
	}

	/** Menambah desa; bisa offline. Mengembalikan pesan galat bila isian tidak sah. */
	addLocation(name: string, krb: KrbZone, estimatedTotal: number): string {
		const user = session.current;
		if (!user) return 'Sesi habis. Silakan masuk lagi.';
		const clean = name.trim().replace(/\s+/g, ' ');
		if (clean.length < 2 || clean.length > 60) return 'Nama desa harus 2–60 karakter.';
		const lower = clean.toLocaleLowerCase('id');
		if (this.locations.some((item) => item.name.toLocaleLowerCase('id') === lower)) {
			return 'Desa ini sudah ada di daftar.';
		}
		if (!Number.isInteger(estimatedTotal) || estimatedTotal < 1 || estimatedTotal > MAX_COUNT) {
			return `Perkiraan jumlah warga harus 1 sampai ${MAX_COUNT.toLocaleString('id-ID')}.`;
		}
		this.#locationQueue.push({
			id: crypto.randomUUID(),
			name: clean,
			krb,
			estimatedTotal,
			username: user.username
		});
		this.#saveQueues();
		void this.#flush();
		return '';
	}

	addDelta(locationId: string, delta: number, kind?: EvacuationLogEntry['kind']) {
		const user = session.current;
		if (!user || !Number.isInteger(delta) || delta === 0) return;
		const next = this.#sum(locationId, kind) + delta;
		if (next < 0 || next > MAX_COUNT) return;
		this.#entryQueue.push({
			id: crypto.randomUUID(),
			locationId,
			delta,
			kind,
			createdAt: new Date().toISOString(),
			officer: user.displayName,
			username: user.username,
			syncStatus: 'pending'
		});
		this.#saveQueues();
		void this.#flush();
	}

	/** Menambah pos; bisa offline. Mengembalikan pesan galat bila isian tidak sah. */
	addPost(name: string, capacity: number): string {
		if (!session.current) return 'Sesi habis. Silakan masuk lagi.';
		const clean = name.trim().replace(/\s+/g, ' ');
		if (clean.length < 2 || clean.length > 60) return 'Nama pos harus 2–60 karakter.';
		const lower = clean.toLocaleLowerCase('id');
		if (this.posts.some((post) => post.name.toLocaleLowerCase('id') === lower)) {
			return 'Pos ini sudah ada di daftar.';
		}
		if (!Number.isInteger(capacity) || capacity < 1 || capacity > MAX_COUNT) {
			return `Kapasitas maksimal harus 1 sampai ${MAX_COUNT.toLocaleString('id-ID')}.`;
		}
		this.updatePost(crypto.randomUUID(), { name: clean, capacity, occupancy: 0 });
		return '';
	}

	/** Perubahan untuk pos yang sama digabung dalam antrean; nilai terakhir yang berlaku. */
	updatePost(id: string, changes: PostChanges) {
		const user = session.current;
		if (!user) return;
		const queued = this.#postQueue.find(
			(item) => item.id === id && item.username === user.username
		);
		this.#postQueue = [
			...this.#postQueue.filter((item) => item !== queued),
			{
				id,
				changes: { ...queued?.changes, ...changes },
				changedAt: new Date().toISOString(),
				username: user.username,
				officer: user.displayName
			}
		];
		this.#saveQueues();
		void this.#flush();
	}

	setFacility(id: string, status: FacilityStatus) {
		const user = session.current;
		if (!user) return;
		this.#facilityQueue = [
			...this.#facilityQueue.filter((item) => item.id !== id),
			{
				id,
				status,
				changedAt: new Date().toISOString(),
				username: user.username,
				officer: user.displayName
			}
		];
		this.#saveQueues();
		void this.#flush();
	}

	/** Koreksi perkiraan awal; butuh jaringan kecuali desa masih antre. Mengembalikan pesan galat. */
	async setTotal(locationId: string, total: number): Promise<string> {
		const queued = this.#locationQueue.find((item) => item.id === locationId);
		if (queued) {
			queued.estimatedTotal = total;
			this.#saveQueues();
			return '';
		}
		try {
			await setEstimatedTotal(locationId, total);
		} catch (error) {
			return this.#fail(error);
		}
		const location = this.#locations.find((item) => item.id === locationId);
		if (location) location.estimatedTotal = total;
		this.#saveCache();
		return '';
	}

	/** Saat keluar: salinan data dibuang, antrean dipertahankan agar tidak hilang. */
	forget() {
		this.#locations = [];
		this.templates = [];
		this.#entries = [];
		this.#facilities = [];
		this.#posts = [];
		this.loaded = false;
		this.error = '';
		removeStorage(CACHE);
	}

	/** Hanya catatan milik petugas yang sedang masuk yang dikirim. */
	async #flush() {
		if (this.#flushing) {
			this.#again = true;
			return;
		}
		this.#flushing = true;
		try {
			do {
				this.#again = false;
				const username = session.current?.username;
				// Desa dikirim lebih dulu agar catatannya punya tujuan.
				for (const item of this.#locationQueue.filter((entry) => entry.username === username)) {
					const { id, name, krb, estimatedTotal } = item;
					const saved = await addEvacuationLocation({ id, name, krb, estimatedTotal });
					this.#locations = [...this.#locations.filter((entry) => entry.id !== saved.id), saved];
					this.#locationQueue = this.#locationQueue.filter((entry) => entry.id !== id);
					this.#saveQueues();
					this.#saveCache();
				}
				for (const item of this.#entryQueue.filter((entry) => entry.username === username)) {
					const { id, locationId, delta, createdAt, kind } = item;
					const saved = await addEvacuationEntry({ id, locationId, delta, createdAt, kind });
					this.#entries = [...this.#entries.filter((entry) => entry.id !== saved.id), saved];
					this.#entryQueue = this.#entryQueue.filter((entry) => entry.id !== id);
					this.#saveQueues();
					this.#saveCache();
				}
				for (const item of this.#postQueue.filter((entry) => entry.username === username)) {
					const saved = await savePost(item.id, item.changes, item.changedAt);
					this.#posts = [...this.#posts.filter((post) => post.id !== saved.id), saved];
					this.#postQueue = this.#postQueue.filter(
						(entry) => entry.id !== item.id || entry.changedAt !== item.changedAt
					);
					this.#saveQueues();
					this.#saveCache();
				}
				for (const item of this.#facilityQueue.filter((entry) => entry.username === username)) {
					const saved = await updateFacilityStatus(item.id, item.status, item.changedAt);
					this.#facilities = this.#facilities.map((facility) =>
						facility.id === saved.id ? saved : facility
					);
					// Perubahan yang lebih baru selama pengiriman tetap diantre.
					this.#facilityQueue = this.#facilityQueue.filter(
						(entry) => entry.id !== item.id || entry.changedAt !== item.changedAt
					);
					this.#saveQueues();
					this.#saveCache();
				}
			} while (this.#again);
		} catch (error) {
			this.#fail(error);
		} finally {
			this.#flushing = false;
		}
	}

	async #load() {
		if (!session.current) return;
		this.loading = true;
		try {
			const [locations, entries, facilities, templates, posts] = await Promise.all([
				listEvacuationLocations(),
				listEvacuationEntries(),
				listFacilities(),
				listMessageTemplates(),
				listPosts()
			]);
			this.#locations = locations;
			this.#entries = entries;
			this.#facilities = facilities;
			this.templates = templates;
			this.#posts = posts;
			this.loaded = true;
			this.error = '';
			this.#saveCache();
		} catch (error) {
			this.error = this.#fail(error);
		} finally {
			this.loading = false;
		}
	}

	#fail(error: unknown): string {
		if (error instanceof ApiError) {
			if (error.code === 'session-expired') session.expire();
			return error.message;
		}
		return 'Gagal memuat data.';
	}

	#saveQueues() {
		writeStorage(LOCATION_QUEUE, this.#locationQueue);
		writeStorage(ENTRY_QUEUE, this.#entryQueue);
		writeStorage(POST_QUEUE, this.#postQueue);
		writeStorage(FACILITY_QUEUE, this.#facilityQueue);
	}

	#saveCache() {
		if (!session.current) return;
		writeStorage(CACHE, {
			locations: this.#locations,
			entries: this.#entries,
			facilities: this.#facilities,
			templates: this.templates,
			posts: this.#posts
		});
	}
}

export const petugas = new PetugasData();
