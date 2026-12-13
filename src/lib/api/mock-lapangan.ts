/**
 * "Server" tiruan untuk data lapangan. Meniru yang WAJIB ditegakkan backend: peran, validasi,
 * versi (konflik), idempoten, waktu server, since/ETag, dan log aktivitas.
 * DATA CONTOH: bukan lokasi atau angka sebenarnya.
 */
import { desaList } from '#lib/data/desa.ts';
import { rings } from '#lib/data/peta-contoh.ts';
import { totalFor } from '#lib/utils/evakuasi.ts';
import { zoneAt } from '#lib/utils/poligon.ts';
import { readStorage, writeStorage } from '#lib/utils/storage.ts';
import {
	COUNT_MAX,
	NOTE_MAX,
	hambatanLabels,
	inBbox,
	isVisible,
	validatePoint
} from '#lib/utils/titik.ts';
import { config } from './config.ts';
import {
	currentActor,
	guarded,
	minutesAgo,
	requireActor,
	scenario,
	respond,
	type Actor
} from './mock-core.ts';
import {
	ApiError,
	type Assignment,
	type AuditLog,
	type EvacuationEvent,
	type AccountState,
	type Instruction,
	type OfficerAccount,
	type OperatorSettings,
	type LocationStatus,
	type MapPoint,
	type PanduApi,
	type PointPatch,
	type ReceiptState,
	type ReportReceipt,
	type SyncQuery,
	type SyncResult
} from './types.ts';

const DB_KEY = 'pandu.mock.db';
const DEFAULT_REPORT_HOURS = 24;
const REPORT_RADIUS_M = 50;
const ONLINE_MS = 2 * 60_000;
const PAGE_SIZE = 20;

type StoredInstruction = Omit<Instruction, 'state'> & {
	receipts: Record<string, ReceiptState>;
	changedAt: string;
};

type StoredAccount = Pick<OfficerAccount, 'name' | 'state' | 'area' | 'createdAt'>;

interface Db {
	points: Record<string, MapPoint>;
	events: EvacuationEvent[];
	statuses: Record<string, LocationStatus>;
	assignments: Assignment[];
	instructions: StoredInstruction[];
	presence: Record<string, { name: string; lastSyncAt: string }>;
	audit: AuditLog[];
	accounts: Record<string, StoredAccount>;
	settings: OperatorSettings;
}

const seedAccounts = (): Record<string, StoredAccount> => ({
	'petugas-a': { name: '[Contoh] Petugas A', state: 'aktif', createdAt: minutesAgo(60) },
	menunggu: { name: '[Contoh] Akun Menunggu', state: 'menunggu', createdAt: minutesAgo(30) }
});

const defaultSettings = (): OperatorSettings => ({
	staleMinutes: config.staleMinutes,
	reportHours: DEFAULT_REPORT_HOURS,
	area: 'Gunung Semeru'
});

function seed(): Db {
	const at = minutesAgo(60);
	const point = (
		data: Pick<MapPoint, 'id' | 'type' | 'name' | 'lat' | 'lng'> & Partial<MapPoint>
	): MapPoint => ({
		status: 'aktif',
		source: 'operator',
		version: 1,
		createdAt: at,
		updatedAt: at,
		zonaKRB: zoneAt(data, rings),
		...data
	});
	const points = [
		point({ id: 'pos-a', type: 'posko', name: '[Contoh] [Nama Posko A]', lat: -8.222, lng: 112.938, occupancy: 0 }),
		point({ id: 'pos-b', type: 'posko', name: '[Contoh] [Nama Posko B]', lat: -8.183, lng: 113.055, occupancy: 0 }),
		point({ id: 'pos-c', type: 'posko', name: '[Contoh] [Nama Posko C]', lat: -8.231, lng: 113.112, occupancy: 0 }),
		...desaList.map((desa) =>
			point({ id: desa.id, type: 'desa', name: `[Contoh] ${desa.name}`, lat: desa.lat, lng: desa.lng })
		),
		point({ id: 'area-1', type: 'area_kritis', name: '[Contoh] [Nama Area Kritis]', lat: -8.17, lng: 112.95 }),
		point({
			id: 'hambatan-1',
			type: 'hambatan',
			name: '[Contoh] Jalan putus',
			hambatanKind: 'jalan_putus',
			radiusM: REPORT_RADIUS_M,
			lat: -8.2,
			lng: 113.0,
			status: 'menunggu',
			source: 'warga'
		})
	];
	return {
		points: Object.fromEntries(points.map((item) => [item.id, item])),
		events: [],
		statuses: {},
		assignments: [],
		instructions: [],
		presence: { 'petugas-a': { name: '[Contoh] Petugas A', lastSyncAt: minutesAgo(20) } },
		audit: [],
		accounts: seedAccounts(),
		settings: defaultSettings()
	};
}

const SIMULATED_MAX = 10;

/**
 * Meniru perubahan yang masuk dari petugas lain: sinkron, lalu sesekali satu catatan evakuasi
 * bertanda "[Contoh]" (paling banyak 10). Matikan dengan `"live": false` pada kunci `pandu.mock`.
 */
export function simulateIncoming(): void {
	if (scenario().live === false) return;
	const db = readDb();
	if (db.accounts['petugas-a']?.state !== 'aktif') return;
	db.presence['petugas-a'] = { name: db.accounts['petugas-a'].name, lastSyncAt: now() };
	const simulated = db.events.filter((event) => event.id.startsWith('sim-'));
	const last = simulated.at(-1)?.serverAt;
	const desa = Object.values(db.points).find((p) => p.type === 'desa' && p.status === 'aktif');
	if (
		desa &&
		simulated.length < SIMULATED_MAX &&
		(!last || Date.now() - Date.parse(last) >= 60_000)
	) {
		db.events.push({
			id: `sim-${simulated.length}`,
			locationId: desa.id,
			delta: 1,
			byUserId: 'petugas-a',
			capturedAt: now(),
			serverAt: now(),
			note: '[Contoh] catatan simulasi',
			syncState: 'synced'
		});
	}
	writeStorage(DB_KEY, db);
}

const isDb = (v: unknown): v is Db | null => typeof v === 'object' && v !== null && 'points' in v;

function readDb(): Db {
	const saved = readStorage<Db | null>(DB_KEY, null, isDb);
	// Data tiruan yang tersimpan dari versi sebelumnya belum punya akun dan pengaturan.
	if (saved) {
		saved.accounts ??= seedAccounts();
		saved.settings ??= defaultSettings();
		return saved;
	}
	const db = seed();
	writeStorage(DB_KEY, db);
	return db;
}

const now = () => new Date().toISOString();
const invalid = (message: string) => new ApiError('invalid-input', message);

/** Menjalankan perubahan lalu menyimpan; bila gagal, tidak ada yang tersimpan. */
function mutate<T>(change: (db: Db) => T): T {
	const db = readDb();
	const result = change(db);
	if (!writeStorage(DB_KEY, db)) throw new ApiError('server', 'Penyimpanan perangkat penuh.');
	return result;
}

function log(
	db: Db,
	actorId: string,
	action: string,
	targetType: AuditLog['targetType'],
	targetId: string
) {
	db.audit.push({ id: crypto.randomUUID(), actorId, action, targetType, targetId, at: now() });
}

function findPoint(db: Db, id: string, ifVersion?: number): MapPoint {
	const point = db.points[id];
	if (!point) throw new ApiError('not-found', 'Titik tidak ditemukan.');
	if (ifVersion !== undefined && point.version !== ifVersion) {
		throw new ApiError('conflict', 'Data sudah berubah, muat ulang.');
	}
	return point;
}

function touch(point: MapPoint, actor: Actor, changes: Partial<MapPoint> = {}): MapPoint {
	Object.assign(point, changes, {
		version: point.version + 1,
		updatedAt: now(),
		updatedBy: actor.name
	});
	point.zonaKRB = zoneAt(point, rings);
	return point;
}

function check(point: MapPoint) {
	const message = validatePoint(point, config.areaBbox);
	if (message) throw invalid(message);
}

/** Lokasi yang bisa punya status: titik aktif selain hambatan. */
function findLocation(db: Db, id: string, types: MapPoint['type'][]): MapPoint {
	const point = db.points[id];
	if (!point || point.status !== 'aktif' || !types.includes(point.type)) {
		throw invalid('Lokasi tidak ditemukan.');
	}
	return point;
}

/** FNV-1a: cukup untuk ETag tiruan. */
function hash(text: string): string {
	let value = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
	return `W/"${(value >>> 0).toString(16)}"`;
}

function delta<T>(
	all: T[],
	changedAt: (item: T) => string,
	query: SyncQuery = {},
	removedIds: string[] = []
): SyncResult<T> {
	const serverTime = now();
	const etag = hash(JSON.stringify(all));
	if (query.etag === etag) {
		return { items: [], removedIds: [], serverTime, etag, notModified: true };
	}
	// ">=" agar perubahan pada milidetik yang sama tidak terlewat; ganda digabung menurut id.
	const items = query.since ? all.filter((item) => changedAt(item) >= query.since!) : all;
	return { items, removedIds, serverTime, etag, notModified: false };
}

/** Warga tidak menerima identitas petugas maupun catatan bebas. */
function forViewer(point: MapPoint, role: 'warga' | Actor['role']): MapPoint {
	if (role !== 'warga') return point;
	const { createdBy, updatedBy, verifiedBy, rejectReason, note, ...open } = point;
	return open;
}

function receipt(db: Db, localId: string): ReportReceipt | undefined {
	let point = db.points[localId];
	if (!point || point.source !== 'warga') return undefined;
	if (point.mergedInto) point = db.points[point.mergedInto] ?? point;
	const state =
		point.status === 'menunggu' ? 'terkirim' : point.status === 'ditolak' ? 'ditolak' : 'diterima';
	return { localId, state, expiresAt: point.expiresAt };
}

/** Petugas hanya memuat data lokasi yang ditugaskan kepadanya. */
function visibleTo<T>(db: Db, actor: Actor, locationId: (item: T) => string) {
	if (actor.role === 'operator') return () => true;
	const mine = new Set(
		db.assignments.filter((a) => a.userId === actor.userId).flatMap((a) => a.locationIds)
	);
	return (item: T) => mine.has(locationId(item));
}

const receiptOrder: ReceiptState[] = ['terkirim', 'terbaca', 'diterima'];
const later = (a: ReceiptState, b: ReceiptState) =>
	receiptOrder.indexOf(a) >= receiptOrder.indexOf(b) ? a : b;

function instructionFor(item: StoredInstruction, actor: Actor): Instruction {
	const { receipts, changedAt, ...rest } = item;
	const states = item.toUserIds.map((id) => receipts[id] ?? 'terkirim');
	const state =
		actor.role === 'petugas'
			? (receipts[actor.userId] ?? 'terkirim')
			: receiptOrder[Math.min(...states.map((s) => receiptOrder.indexOf(s)))];
	return { ...rest, state };
}

function toAccount(db: Db, userId: string): OfficerAccount {
	const lastSyncAt = db.presence[userId]?.lastSyncAt;
	return {
		userId,
		...db.accounts[userId],
		lastSyncAt,
		online: !!lastSyncAt && Date.now() - Date.parse(lastSyncAt) < ONLINE_MS
	};
}

/**
 * Pemeriksaan akun saat petugas masuk. Di tiruan, nama yang belum dikenal langsung aktif;
 * backend WAJIB hanya menerima akun yang sudah disetujui operator.
 */
export function signInAccount(userId: string, name: string): void {
	mutate((db) => {
		const state: AccountState = db.accounts[userId]?.state ?? 'aktif';
		if (state === 'menunggu') {
			throw new ApiError('pending-approval', 'Akun Anda menunggu persetujuan.');
		}
		if (state === 'nonaktif') throw new ApiError('forbidden', 'Akun Anda dinonaktifkan.');
		db.accounts[userId] ??= { name, state, createdAt: now() };
		db.presence[userId] = { name: db.accounts[userId].name, lastSyncAt: now() };
	});
}

type FieldMethods =
	| 'listPoints'
	| 'createPoint'
	| 'proposePointChange'
	| 'updatePoint'
	| 'verifyPoint'
	| 'archivePoint'
	| 'submitCitizenReport'
	| 'listMyReports'
	| 'addEvacuationEvent'
	| 'listEvacuationEvents'
	| 'setLocationStatus'
	| 'listLocationStatuses'
	| 'listPresence'
	| 'sendHeartbeat'
	| 'listAssignments'
	| 'createAssignment'
	| 'ackAssignment'
	| 'listInstructions'
	| 'createInstruction'
	| 'ackInstruction'
	| 'listAuditLog'
	| 'listAccounts'
	| 'updateAccount'
	| 'getSettings'
	| 'saveSettings';

export const fieldMock: Pick<PanduApi, FieldMethods> = {
	listPoints: (role, query) =>
		respond(() => {
			const actor = currentActor();
			if (role !== 'warga') requireActor(role === 'operator' ? 'operator' : undefined);
			const points = Object.values(readDb().points);
			const visible = points.filter((point) => isVisible(point, role, actor?.userId));
			const shown = new Set(visible.map((point) => point.id));
			const since = query?.since;
			const removed = since
				? points.filter(
						(point) =>
							!shown.has(point.id) &&
							(point.updatedAt >= since || (point.expiresAt ?? '') >= since)
					)
				: [];
			return delta(
				visible.map((point) => forViewer(point, role)),
				(point) => point.updatedAt,
				query,
				removed.map((point) => point.id)
			);
		}, true),

	createPoint: (input) =>
		guarded((_, actor) =>
			mutate((db) => {
				const existing = db.points[input.id];
				if (existing) {
					if (existing.createdBy !== actor.userId) throw invalid('ID titik sudah dipakai.');
					return existing;
				}
				const operator = actor.role === 'operator';
				const sms = operator && input.source === 'sms';
				const at = now();
				const point: MapPoint = {
					id: input.id,
					type: input.type,
					name: input.name.trim(),
					lat: input.lat,
					lng: input.lng,
					radiusM: input.radiusM,
					hambatanKind: input.hambatanKind,
					note: input.note?.trim() || undefined,
					capacity: input.capacity,
					occupancy: input.occupancy,
					estimatedTotal: input.estimatedTotal,
					zonaKRB: zoneAt(input, rings),
					status: operator && !sms ? 'aktif' : 'menunggu',
					source: sms ? 'sms' : actor.role,
					version: 1,
					createdBy: actor.userId,
					createdAt: at,
					capturedAt: input.capturedAt,
					updatedAt: at,
					updatedBy: actor.name,
					...(operator && !sms ? { verifiedBy: actor.name, verifiedAt: at } : {})
				};
				check(point);
				db.points[point.id] = point;
				log(db, actor.userId, 'tambah', 'titik', point.id);
				return point;
			})
		),

	proposePointChange: (input) =>
		guarded(
			(_, actor) =>
				mutate((db) => {
					if (db.points[input.id]) return db.points[input.id];
					const target = findPoint(db, input.targetId);
					if (target.status !== 'aktif') throw invalid('Titik ini tidak bisa diubah.');
					const changes = input.action === 'ubah' ? input.changes : undefined;
					if (input.action === 'ubah' && !Object.keys(changes ?? {}).length) {
						throw invalid('Belum ada perubahan yang diusulkan.');
					}
					const at = now();
					const point: MapPoint = {
						...target,
						...changes,
						id: input.id,
						status: 'menunggu',
						source: 'petugas',
						version: 1,
						note: input.note?.trim() || undefined,
						createdBy: actor.userId,
						createdAt: at,
						capturedAt: input.capturedAt,
						updatedAt: at,
						updatedBy: actor.name,
						verifiedBy: undefined,
						verifiedAt: undefined,
						proposal: { targetId: target.id, action: input.action, changes }
					};
					check(point);
					db.points[point.id] = point;
					log(db, actor.userId, `usul ${input.action}`, 'titik', target.id);
					return point;
				}),
			'petugas'
		),

	updatePoint: (id, patch, ifVersion) =>
		guarded((_, actor) =>
			mutate((db) => {
				const point = findPoint(db, id, ifVersion);
				if (actor.role === 'petugas') {
					const allowed = Object.keys(patch).every((key) => key === 'capacity' || key === 'occupancy');
					if (point.type !== 'posko' || point.status !== 'aktif' || !allowed) {
						throw new ApiError('forbidden', 'Petugas hanya bisa mengusulkan perubahan ini.');
					}
				}
				check({ ...point, ...patch });
				touch(point, actor, patch);
				log(db, actor.userId, 'ubah', 'titik', id);
				return point;
			})
		),

	verifyPoint: (id, action, options) =>
		guarded(
			(_, actor) =>
				mutate((db) => {
					const point = findPoint(db, id, options.ifVersion);
					if (point.status !== 'menunggu') {
						throw new ApiError('conflict', 'Data sudah berubah, muat ulang.');
					}
					const verified = { verifiedBy: actor.name, verifiedAt: now() };

					if (action === 'reject') {
						const reason = options.reason?.trim();
						if (!reason || reason.length > NOTE_MAX) throw invalid('Isi alasan singkat penolakan.');
						touch(point, actor, { ...verified, status: 'ditolak', rejectReason: reason });
					} else if (action === 'merge') {
						const target = findPoint(db, options.mergeIntoId ?? '');
						if (
							target.id === id ||
							target.type !== point.type ||
							target.proposal ||
							point.proposal ||
							!['aktif', 'menunggu'].includes(target.status)
						) {
							throw invalid('Titik tujuan gabung tidak sah.');
						}
						touch(target, actor, {
							reportCount: (target.reportCount ?? 1) + (point.reportCount ?? 1)
						});
						touch(point, actor, { ...verified, status: 'arsip', mergedInto: target.id });
					} else if (point.proposal) {
						const target = findPoint(db, point.proposal.targetId);
						if (target.status !== 'aktif') {
							throw new ApiError('conflict', 'Data sudah berubah, muat ulang.');
						}
						const changes: PointPatch = point.proposal.changes ?? {};
						check({ ...target, ...changes });
						touch(
							target,
							actor,
							point.proposal.action === 'hapus' ? { status: 'arsip' } : { ...changes, ...verified }
						);
						touch(point, actor, { ...verified, status: 'arsip', mergedInto: target.id });
					} else {
						const expires =
							point.type === 'hambatan' && (point.source === 'warga' || point.source === 'sms');
						const hours = options.expiresInHours ?? db.settings.reportHours;
						if (expires && !(hours > 0 && hours <= 24 * 30)) throw invalid('Masa berlaku tidak sah.');
						touch(point, actor, {
							...verified,
							status: 'aktif',
							expiresAt: expires ? new Date(Date.now() + hours * 3_600_000).toISOString() : undefined
						});
					}
					log(db, actor.userId, action, 'titik', id);
					return point;
				}),
			'operator'
		),

	archivePoint: (id, ifVersion) =>
		guarded(
			(_, actor) =>
				mutate((db) => {
					const point = touch(findPoint(db, id, ifVersion), actor, { status: 'arsip' });
					log(db, actor.userId, 'arsip', 'titik', id);
					return point;
				}),
			'operator'
		),

	submitCitizenReport: (input) =>
		respond(
			() =>
				mutate((db) => {
					const existing = receipt(db, input.localId);
					if (existing) return existing;
					const note = input.note?.trim();
					if (
						!input.localId ||
						db.points[input.localId] ||
						!(input.hambatanKind in hambatanLabels) ||
						!inBbox(input, config.areaBbox) ||
						(note?.length ?? 0) > NOTE_MAX ||
						Number.isNaN(Date.parse(input.capturedAt))
					) {
						throw invalid('Laporan tidak lengkap atau tidak sah.');
					}
					const at = now();
					db.points[input.localId] = {
						id: input.localId,
						type: 'hambatan',
						name: hambatanLabels[input.hambatanKind],
						hambatanKind: input.hambatanKind,
						radiusM: REPORT_RADIUS_M,
						lat: input.lat,
						lng: input.lng,
						note: note || undefined,
						zonaKRB: zoneAt(input, rings),
						status: 'menunggu',
						source: 'warga',
						version: 1,
						createdAt: at,
						capturedAt: input.capturedAt,
						updatedAt: at
					};
					log(db, 'warga', 'lapor', 'titik', input.localId);
					return receipt(db, input.localId)!;
				}),
			true
		),

	listMyReports: (localIds) =>
		respond(() => {
			const db = readDb();
			return localIds.flatMap((id) => receipt(db, id) ?? []);
		}, true),

	addEvacuationEvent: (input) =>
		guarded((_, actor) =>
			mutate((db) => {
				const existing = db.events.find((event) => event.id === input.id);
				if (existing) return existing;
				findLocation(db, input.locationId, ['desa', 'area_kritis']);
				if (!Number.isInteger(input.delta) || !input.delta || Math.abs(input.delta) > COUNT_MAX) {
					throw invalid('Jumlah harus bilangan bulat dan bukan nol.');
				}
				if (totalFor(db.events, input.locationId) + input.delta < 0) {
					throw invalid('Koreksi melebihi jumlah yang tercatat.');
				}
				const event: EvacuationEvent = {
					id: input.id,
					locationId: input.locationId,
					delta: input.delta,
					note: input.note?.trim() || undefined,
					capturedAt: input.capturedAt,
					byUserId: actor.userId,
					serverAt: now(),
					syncState: 'synced'
				};
				db.events.push(event);
				log(db, actor.userId, 'catat', 'evakuasi', input.locationId);
				return event;
			})
		),

	listEvacuationEvents: (query) =>
		guarded((_, actor) => {
			const db = readDb();
			const events = db.events.filter(visibleTo(db, actor, (event) => event.locationId));
			return delta(events, (event) => event.serverAt!, query);
		}),

	setLocationStatus: (locationId, status) =>
		guarded((_, actor) =>
			mutate((db) => {
				findLocation(db, locationId, ['desa', 'area_kritis', 'posko']);
				const previous = db.statuses[locationId];
				const clash =
					!!previous &&
					previous.status !== status &&
					previous.updatedBy !== actor.name &&
					Date.now() - Date.parse(previous.updatedAt) < config.conflictMinutes * 60_000;
				const next: LocationStatus = {
					locationId,
					status,
					updatedBy: actor.name,
					updatedAt: now(),
					// Tanda konflik bertahan sampai operator menetapkan status.
					conflict: actor.role !== 'operator' && (clash || !!previous?.conflict)
				};
				db.statuses[locationId] = next;
				log(db, actor.userId, status, 'status-lokasi', locationId);
				return next;
			})
		),

	listLocationStatuses: (query) =>
		guarded((_, actor) => {
			const db = readDb();
			const items = Object.values(db.statuses).filter(
				visibleTo(db, actor, (item) => item.locationId)
			);
			return delta(items, (item) => item.updatedAt, query);
		}),

	listPresence: () =>
		guarded(
			() =>
				Object.entries(readDb().presence).map(([userId, item]) => ({
					userId,
					...item,
					online: Date.now() - Date.parse(item.lastSyncAt) < ONLINE_MS
				})),
			'operator'
		),

	sendHeartbeat: () =>
		guarded((_, actor) =>
			mutate((db) => {
				db.presence[actor.userId] = { name: actor.name, lastSyncAt: now() };
			})
		),

	listAssignments: (query) =>
		guarded((_, actor) => {
			const all = readDb().assignments;
			return delta(
				actor.role === 'operator' ? all : all.filter((item) => item.userId === actor.userId),
				(item) => item.ackAt ?? item.sentAt,
				query
			);
		}),

	createAssignment: (userId, locationIds) =>
		guarded(
			(_, actor) =>
				mutate((db) => {
					if (!userId || !locationIds.length) throw invalid('Pilih petugas dan lokasi.');
					if (db.accounts[userId]?.state !== 'aktif') throw invalid('Akun petugas tidak aktif.');
					locationIds.forEach((id) => findLocation(db, id, ['desa', 'area_kritis', 'posko']));
					const item: Assignment = {
						id: crypto.randomUUID(),
						userId,
						locationIds: [...new Set(locationIds)],
						state: 'terkirim',
						sentAt: now()
					};
					db.assignments.push(item);
					log(db, actor.userId, 'tugaskan', 'penugasan', item.id);
					return item;
				}),
			'operator'
		),

	ackAssignment: (id, state) =>
		guarded(
			(_, actor) =>
				mutate((db) => {
					const item = db.assignments.find((a) => a.id === id && a.userId === actor.userId);
					if (!item) throw new ApiError('not-found', 'Penugasan tidak ditemukan.');
					if (later(item.state, state) !== item.state) {
						item.state = state;
						item.ackAt = now();
						log(db, actor.userId, state, 'penugasan', id);
					}
					return item;
				}),
			'petugas'
		),

	listInstructions: (query) =>
		guarded((_, actor) => {
			const mine = readDb().instructions.filter(
				(item) => actor.role === 'operator' || item.toUserIds.includes(actor.userId)
			);
			const changed = new Map(mine.map((item) => [item.id, item.changedAt]));
			return delta(
				mine.map((item) => instructionFor(item, actor)),
				(item) => changed.get(item.id)!,
				query
			);
		}),

	createInstruction: (toUserIds, text) =>
		guarded(
			(_, actor) =>
				mutate((db) => {
					const clean = text.trim();
					if (!toUserIds.length || !clean || clean.length > 500) {
						throw invalid('Pilih penerima dan isi instruksi (maksimal 500 karakter).');
					}
					const at = now();
					const item: StoredInstruction = {
						id: crypto.randomUUID(),
						toUserIds: [...new Set(toUserIds)],
						text: clean,
						sentAt: at,
						changedAt: at,
						receipts: {}
					};
					db.instructions.push(item);
					log(db, actor.userId, 'kirim', 'instruksi', item.id);
					return instructionFor(item, actor);
				}),
			'operator'
		),

	ackInstruction: (id, state) =>
		guarded(
			(_, actor) =>
				mutate((db) => {
					const item = db.instructions.find(
						(i) => i.id === id && i.toUserIds.includes(actor.userId)
					);
					if (!item) throw new ApiError('not-found', 'Instruksi tidak ditemukan.');
					const current = item.receipts[actor.userId] ?? 'terkirim';
					if (later(current, state) !== current) {
						item.receipts[actor.userId] = state;
						item.changedAt = now();
						log(db, actor.userId, state, 'instruksi', id);
					}
					return instructionFor(item, actor);
				}),
			'petugas'
		),

	listAuditLog: (page = 1, search = '') =>
		guarded(() => {
			const db = readDb();
			const wanted = search.trim().toLowerCase();
			// Cocokkan juga nama petugas dan nama titik, bukan hanya ID.
			const all = db.audit.filter((entry) =>
				[
					entry.action,
					entry.targetType,
					entry.actorId,
					db.accounts[entry.actorId]?.name,
					db.accounts[entry.targetId]?.name,
					db.points[entry.targetId]?.name
				]
					.join(' ')
					.toLowerCase()
					.includes(wanted)
			);
			const end = all.length - (Math.max(1, page) - 1) * PAGE_SIZE;
			return {
				items: all.slice(Math.max(0, end - PAGE_SIZE), Math.max(0, end)).reverse(),
				total: all.length
			};
		}, 'operator'),

	listAccounts: () =>
		guarded(() => {
			const db = readDb();
			return Object.keys(db.accounts).map((userId) => toAccount(db, userId));
		}, 'operator'),

	updateAccount: (userId, patch) =>
		guarded(
			(_, actor) =>
				mutate((db) => {
					const account = db.accounts[userId];
					if (!account) throw new ApiError('not-found', 'Akun tidak ditemukan.');
					if (patch.area !== undefined) {
						const area = patch.area.trim();
						if (area.length > 60) throw invalid('Wilayah maksimal 60 karakter.');
						account.area = area || undefined;
						log(db, actor.userId, 'ubah wilayah', 'akun', userId);
					}
					if (patch.state) {
						if (patch.state !== 'aktif' && patch.state !== 'nonaktif') {
							throw invalid('Status akun tidak sah.');
						}
						account.state = patch.state;
						const action = patch.state === 'aktif' ? 'aktifkan' : 'nonaktifkan';
						log(db, actor.userId, action, 'akun', userId);
					}
					return toAccount(db, userId);
				}),
			'operator'
		),

	getSettings: () => guarded(() => readDb().settings, 'operator'),

	saveSettings: (input) =>
		guarded(
			(_, actor) =>
				mutate((db) => {
					const area = input.area.trim();
					const whole = (n: number, min: number, max: number) =>
						Number.isInteger(n) && n >= min && n <= max;
					if (
						!whole(input.staleMinutes, 5, 1440) ||
						!whole(input.reportHours, 1, 720) ||
						area.length < 2 ||
						area.length > 60
					) {
						throw invalid('Pengaturan tidak sah.');
					}
					db.settings = {
						staleMinutes: input.staleMinutes,
						reportHours: input.reportHours,
						area
					};
					log(db, actor.userId, 'simpan', 'pengaturan', 'operator');
					return db.settings;
				}),
			'operator'
		)
};
