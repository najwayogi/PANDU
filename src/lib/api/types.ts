export type AlertLevel = 1 | 2 | 3 | 4;

/** Data RESMI. Tampilkan apa adanya: jangan menafsirkan ulang atau memprakirakan. */
export interface VolcanoStatus {
	level: AlertLevel;
	name: string;
	recommendation: string;
	updatedAt: string; // ISO 8601
	source: 'MAGMA Indonesia, PVMBG';
}

/** ESTIMASI aplikasi (bukan data resmi). */
export interface ImpactEstimate {
	minMinutes: number;
	maxMinutes: number;
	scope: 'lava-lahar';
	computedAt: string;
}

export interface LatLng {
	lat: number;
	lng: number;
}

export interface Shelter extends LatLng {
	id: string;
	name: string;
	/** Dihitung di perangkat dari posisi pengguna. */
	distanceKm: number;
	capacity?: number;
	occupancy?: number;
	updatedAt?: string;
	updatedBy?: string;
}

export type SyncStatus = 'synced' | 'pending';

/** Pos pengungsian yang dikelola petugas. */
export interface EvacuationPost {
	id: string;
	name: string;
	/** Kapasitas maksimal dalam jiwa; kosong bila belum diisi. */
	capacity?: number;
	occupancy: number;
	updatedAt?: string;
	updatedBy?: string;
	syncStatus?: SyncStatus;
}

/** Hanya isian yang diubah, agar ubahan petugas lain pada isian berbeda tidak tertimpa. */
export type PostChanges = Partial<Pick<EvacuationPost, 'name' | 'capacity' | 'occupancy'>>;

export type KrbZone = 1 | 2 | 3;

/** Desa yang didata petugas. Koordinat belum ada bila diketik manual. */
export interface EvacuationLocation extends Partial<LatLng> {
	id: string;
	name: string;
	krb: KrbZone;
	/** Perkiraan awal jumlah warga. Kekurangannya dicatat sebagai entri `tambahan-warga`. */
	estimatedTotal: number;
	syncStatus?: SyncStatus;
}

/** `id` dibuat di perangkat agar kirim ulang dari antrean offline tidak menggandakan desa. */
export type NewEvacuationLocation = Pick<
	EvacuationLocation,
	'id' | 'name' | 'krb' | 'estimatedTotal'
>;

/** Log append-only: koreksi dicatat sebagai entri baru dengan delta negatif. */
export interface EvacuationLogEntry {
	id: string;
	locationId: string;
	delta: number;
	/** Kosong = jumlah dievakuasi; `tambahan-warga` = menambah perkiraan jumlah warga. */
	kind?: 'tambahan-warga';
	officer: string;
	createdAt: string;
	syncStatus: SyncStatus;
}

/** Dibuat di perangkat agar kirim ulang dari antrean offline tidak tercatat dua kali. */
export type NewEvacuationEntry = Pick<
	EvacuationLogEntry,
	'id' | 'locationId' | 'delta' | 'createdAt' | 'kind'
>;

export type FacilityType = 'faskes' | 'sekolah' | 'titik-kumpul';

export type FacilityStatus = 'belum-dicek' | 'sedang-dievakuasi' | 'sudah-kosong' | 'butuh-bantuan';

export interface FacilityCheck extends LatLng {
	id: string;
	name: string;
	type: FacilityType;
	status: FacilityStatus;
	updatedAt?: string;
	updatedBy?: string;
	syncStatus?: SyncStatus;
}

export type MessageKind = 'kenaikan-status' | 'evakuasi-dimulai' | 'update-progres' | 'abu-vulkanik';

export interface MessageTemplate {
	id: MessageKind;
	title: string;
	body: string;
}

export interface Session {
	username: string;
	displayName: string;
	expiresAt: string;
}

export type ApiErrorCode =
	| 'network'
	| 'server'
	| 'invalid-input'
	| 'invalid-credentials'
	| 'pending-approval'
	| 'session-expired';

export class ApiError extends Error {
	constructor(
		readonly code: ApiErrorCode,
		message: string
	) {
		super(message);
		this.name = 'ApiError';
	}
}

/** Kontrak yang harus dipenuhi mock maupun backend. */
export interface PanduApi {
	getVolcanoStatus(): Promise<VolcanoStatus>;
	/** `areaId` = desa terdekat; koordinat pengguna tidak pernah dikirim. */
	getImpactEstimate(areaId: string): Promise<ImpactEstimate | null>;
	listShelters(): Promise<Omit<Shelter, 'distanceKm'>[]>;
	login(username: string, password: string): Promise<Session>;
	logout(): Promise<void>;
	listEvacuationLocations(): Promise<EvacuationLocation[]>;
	/** Idempoten menurut `location.id`. */
	addEvacuationLocation(location: NewEvacuationLocation): Promise<EvacuationLocation>;
	setEstimatedTotal(locationId: string, total: number): Promise<void>;
	listEvacuationEntries(): Promise<EvacuationLogEntry[]>;
	/** Idempoten menurut `entry.id`. Nama petugas ditentukan server dari sesi. */
	addEvacuationEntry(entry: NewEvacuationEntry): Promise<EvacuationLogEntry>;
	listFacilities(): Promise<FacilityCheck[]>;
	/** `changedAt` = waktu petugas mengubah status (bisa lebih awal dari waktu terkirim). */
	updateFacilityStatus(id: string, status: FacilityStatus, changedAt: string): Promise<FacilityCheck>;
	listPosts(): Promise<EvacuationPost[]>;
	/** Membuat pos bila `id` belum ada, selain itu memperbaruinya. */
	savePost(id: string, changes: PostChanges, changedAt: string): Promise<EvacuationPost>;
	listMessageTemplates(): Promise<MessageTemplate[]>;
}
