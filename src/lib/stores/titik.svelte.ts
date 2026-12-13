/**
 * Titik di peta: cache per peran (tetap tampil saat offline), pembaruan since/ETag, dan
 * antrean tulis petugas di IndexedDB.
 */
import {
	ackAssignment,
	ackInstruction,
	addEvacuationEvent,
	createPoint,
	listPoints,
	proposePointChange,
	setLocationStatus,
	updatePoint
} from '#lib/api/client.ts';
import { ApiError, type MapPoint, type NewPoint, type PointPatch, type PointProposal, type Role } from '#lib/api/types.ts';
import { describeResult, flushQueue, type QueueItem, type QueuedAction } from '#lib/utils/antrean.ts';
import { idbAll, idbDelete, idbPut } from '#lib/utils/idb.ts';
import { readStorage, removeStorage, writeStorage } from '#lib/utils/storage.ts';
import { session } from './session.svelte.ts';

interface Cache {
	items: MapPoint[];
	since?: string;
	etag?: string;
}

const cacheKey = (role: Role) => `pandu.titik.${role}`;
const isCache = (v: unknown): v is Cache =>
	typeof v === 'object' && v !== null && Array.isArray((v as Cache).items);

function send(action: QueuedAction): Promise<unknown> {
	switch (action.kind) {
		case 'tambah':
			return createPoint(action.point);
		case 'usul':
			return proposePointChange(action.proposal);
		case 'ubah':
			return updatePoint(action.pointId, action.patch, action.ifVersion);
		case 'evakuasi':
			return addEvacuationEvent(action.event);
		case 'status':
			return setLocationStatus(action.locationId, action.status, action.capturedAt);
		case 'terima':
			return action.target === 'penugasan'
				? ackAssignment(action.targetId, 'diterima')
				: ackInstruction(action.targetId, 'diterima');
	}
}

class PointStore {
	role = $state<Role>('warga');
	error = $state('');
	/** Hasil pengiriman antrean terakhir. */
	result = $state('');
	#items = $state.raw<MapPoint[]>([]);
	#queue = $state.raw<QueueItem[]>([]);
	#since?: string;
	#etag?: string;
	#syncing: Promise<void> | null = null;
	/** Menerima balasan server sebelum catatan keluar dari antrean, agar angka tidak "turun". */
	onSent?: (action: QueuedAction, result: unknown) => void;

	mine = $derived(this.#queue.filter((item) => item.owner === session.current?.username));
	pending = $derived(this.mine.filter((item) => !item.error).length);
	failed = $derived(this.mine.filter((item) => item.error));

	/** Data server ditambah perubahan yang masih di antrean (ditandai 'pending'). */
	points = $derived.by(() => {
		const byId = new Map(this.#items.map((point) => [point.id, point]));
		if (this.role === 'petugas') {
			for (const { action, createdAt, error } of this.mine) {
				if (error) continue;
				if (action.kind === 'tambah') {
					byId.set(action.point.id, {
						...action.point,
						source: 'petugas',
						status: 'menunggu',
						version: 0,
						createdAt,
						updatedAt: createdAt,
						syncState: 'pending'
					});
				} else if (action.kind === 'ubah' || action.kind === 'usul') {
					const id = action.kind === 'ubah' ? action.pointId : action.proposal.targetId;
					const point = byId.get(id);
					if (!point) continue;
					const patch = action.kind === 'ubah' ? action.patch : {};
					byId.set(id, { ...point, ...patch, syncState: 'pending' });
				}
			}
		}
		const now = Date.now();
		return [...byId.values()].filter(
			(point) => this.role === 'operator' || !point.expiresAt || Date.parse(point.expiresAt) > now
		);
	});

	async open(role: Role) {
		if (this.role !== role || !this.#items.length) {
			const cache = readStorage<Cache>(cacheKey(role), { items: [] }, isCache);
			this.role = role;
			this.#items = cache.items;
			this.#since = cache.since;
			this.#etag = cache.etag;
			this.result = '';
		}
		// Sinkron untuk peran lain yang masih berjalan diselesaikan dulu.
		await this.#syncing;
		await this.sync();
	}

	/** Kirim antrean lalu ambil perubahan. Panggilan bersamaan digabung. */
	sync(): Promise<void> {
		this.#syncing ??= this.#run().finally(() => (this.#syncing = null));
		return this.#syncing;
	}

	async #run() {
		const role = this.role;
		if (role === 'petugas' && session.current) {
			await this.#readQueue();
			const outcome = await flushQueue(this.mine, async (action) => {
				const result = await send(action);
				this.onSent?.(action, result);
			});
			const sent = new Set(
				this.mine.filter((item) => outcome.sent.includes(item.id)).map((i) => i.createdAt)
			);
			// Catatan yang diubah saat sedang dikirim tidak ikut dibuang.
			await this.#readQueue();
			for (const item of this.mine) {
				if (outcome.sent.includes(item.id) && sent.has(item.createdAt)) {
					await idbDelete(item.id).catch(() => {});
				}
			}
			for (const item of outcome.failed) await idbPut(item).catch(() => {});
			if (outcome.sent.length || outcome.failed.length) {
				this.result = describeResult(outcome);
				await this.#readQueue();
				this.#since = this.#etag = undefined;
			}
		}
		try {
			const data = await listPoints(role, { since: this.#since, etag: this.#etag });
			if (this.role !== role) return;
			this.error = '';
			if (data.notModified) return;
			const byId = new Map((this.#since ? this.#items : []).map((point) => [point.id, point]));
			for (const point of data.items) byId.set(point.id, point);
			for (const id of data.removedIds) byId.delete(id);
			this.#items = [...byId.values()];
			this.#since = data.serverTime;
			this.#etag = data.etag;
			writeStorage(cacheKey(role), { items: this.#items, since: this.#since, etag: this.#etag });
		} catch (error) {
			this.error = error instanceof ApiError ? error.message : 'Gagal memuat titik.';
		}
	}

	async #readQueue() {
		try {
			this.#queue = await idbAll<QueueItem>();
		} catch {
			// IndexedDB diblokir: antrean hanya ada di memori selama aplikasi terbuka.
		}
	}

	/** Semua aksi tulis petugas lewat sini. `id` sama = ganti catatan yang belum terkirim. */
	async enqueue(id: string, action: QueuedAction) {
		const item: QueueItem = {
			id,
			owner: session.current?.username ?? '',
			createdAt: new Date().toISOString(),
			action
		};
		try {
			await idbPut(item);
		} catch {
			throw new ApiError('server', 'Penyimpanan perangkat tidak tersedia. Catatan tidak tersimpan.');
		}
		this.#queue = [...this.#queue.filter((other) => other.id !== id), item];
		// Kirim di latar (setelah sinkron yang sedang berjalan), tanpa menahan layar.
		void Promise.resolve(this.#syncing).then(() => this.sync());
	}

	/** Operator langsung ke server; petugas lewat antrean agar bisa offline. */
	async add(point: NewPoint) {
		if (this.role === 'operator') {
			await createPoint(point);
			await this.sync();
			return;
		}
		return this.enqueue(point.id, { kind: 'tambah', point });
	}

	propose(proposal: PointProposal, note?: string) {
		const id = crypto.randomUUID();
		return this.enqueue(id, {
			kind: 'usul',
			proposal: { ...proposal, id, note, capturedAt: new Date().toISOString() }
		});
	}

	/** Perubahan berikutnya pada titik yang sama digabung agar tidak konflik dengan diri sendiri. */
	update(point: MapPoint, patch: PointPatch) {
		const id = `ubah-${point.id}`;
		const queued = this.mine.find((item) => item.id === id && !item.error)?.action;
		const previous = queued?.kind === 'ubah' ? queued : null;
		return this.enqueue(id, {
			kind: 'ubah',
			pointId: point.id,
			patch: { ...previous?.patch, ...patch },
			ifVersion: previous?.ifVersion ?? point.version
		});
	}

	async discard(id: string) {
		await idbDelete(id).catch(() => {});
		this.#queue = this.#queue.filter((item) => item.id !== id);
		// Ambil ulang dari awal agar perangkat memakai data server terbaru.
		await this.reload();
	}

	reload() {
		this.#since = this.#etag = undefined;
		return this.sync();
	}

	/** Saat keluar: cache petugas/operator dibuang, antrean tetap tersimpan. */
	forget() {
		removeStorage(cacheKey('petugas'));
		removeStorage(cacheKey('operator'));
		this.#items = [];
		this.#since = this.#etag = undefined;
		this.role = 'warga';
		this.result = '';
	}
}

export const titik = new PointStore();
