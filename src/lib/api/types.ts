export type AlertLevel = 1 | 2 | 3 | 4;

/** Data RESMI. Tampilkan apa adanya: jangan menafsirkan ulang atau memprakirakan. */
export interface VolcanoStatus {
	level: AlertLevel;
	name: string;
	recommendation: string;
	updatedAt: string; // ISO 8601
	source: 'MAGMA Indonesia';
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

/** Warga tidak login; hanya petugas dan operator yang punya sesi. */
export type Role = 'warga' | 'petugas' | 'operator';

export interface Session {
	/** Ditentukan backend. Sesi lama tanpa isian ini dianggap petugas. */
	role?: Exclude<Role, 'warga'>;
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
	| 'session-expired'
	| 'forbidden'
	| 'not-found'
	/** `ifVersion` tidak cocok: data sudah diubah orang lain. */
	| 'conflict'
	| 'rate-limited';

export class ApiError extends Error {
	constructor(
		readonly code: ApiErrorCode,
		message: string
	) {
		super(message);
		this.name = 'ApiError';
	}
}

/* ------------------------------------------------------------------ *
 * Data lapangan: titik, evakuasi, laporan warga, penugasan.
 * ------------------------------------------------------------------ */

export type PointType = 'posko' | 'desa' | 'area_kritis' | 'hambatan';
export type PointSource = 'warga' | 'petugas' | 'operator' | 'sms';
export type PointStatus = 'menunggu' | 'aktif' | 'ditolak' | 'arsip';
export type HambatanKind =
	| 'jalan_putus'
	| 'jembatan_rusak'
	| 'lahar_melintas'
	| 'jalan_tertutup'
	| 'lainnya';
export type SyncState = 'pending' | 'synced';

export interface MapPoint extends LatLng {
	id: string;
	type: PointType;
	name: string;
	radiusM?: number;
	hambatanKind?: HambatanKind;
	status: PointStatus;
	source: PointSource;
	/** Naik setiap perubahan; dipakai untuk `ifVersion`. */
	version: number;
	note?: string;
	capacity?: number;
	occupancy?: number;
	estimatedTotal?: number;
	/** Dihitung server dari koordinat; kosong = di luar zona. */
	zonaKRB?: KrbZone;
	createdBy?: string;
	createdAt: string;
	/** Waktu di perangkat. Hanya untuk "dicatat di lapangan pukul …". */
	capturedAt?: string;
	/** Waktu server; dipakai untuk urutan. */
	updatedAt: string;
	updatedBy?: string;
	verifiedBy?: string;
	verifiedAt?: string;
	rejectReason?: string;
	/** Untuk laporan terkelompok. */
	reportCount?: number;
	/** Laporan hambatan tidak tampil ke warga setelah waktu ini. */
	expiresAt?: string;
	/** Terisi bila entri antrean ini digabung ke titik lain. */
	mergedInto?: string;
	/** Terisi bila entri antrean ini adalah USULAN terhadap titik yang sudah ada. */
	proposal?: PointProposal;
	/** Hanya di perangkat: 'pending' = masih di antrean offline. */
	syncState?: SyncState;
}

export type PointPatch = Partial<
	Pick<
		MapPoint,
		| 'name'
		| 'lat'
		| 'lng'
		| 'radiusM'
		| 'hambatanKind'
		| 'note'
		| 'capacity'
		| 'occupancy'
		| 'estimatedTotal'
	>
>;

/** `id` dibuat di perangkat agar kirim ulang tidak menggandakan titik. */
export type NewPoint = Pick<MapPoint, 'id' | 'type' | 'lat' | 'lng'> &
	PointPatch & {
		name: string;
		capturedAt: string;
		/** Khusus operator: hasil salin SMS, tetap harus diverifikasi. */
		source?: 'sms';
	};

export interface PointProposal {
	targetId: string;
	action: 'ubah' | 'hapus';
	changes?: PointPatch;
}

export interface NewPointProposal extends PointProposal {
	id: string;
	note?: string;
	capturedAt: string;
}

export type VerifyAction = 'approve' | 'reject' | 'merge';

export interface VerifyOptions {
	ifVersion: number;
	/** Wajib untuk 'reject'. */
	reason?: string;
	/** Wajib untuk 'merge'. */
	mergeIntoId?: string;
	/** Masa berlaku laporan hambatan yang disetujui. */
	expiresInHours?: number;
}

/** Jumlah dievakuasi = jumlah semua `delta`. Catatan tidak pernah ditimpa. */
export interface EvacuationEvent {
	id: string;
	locationId: string;
	/** Negatif untuk koreksi. */
	delta: number;
	byUserId: string;
	capturedAt: string;
	serverAt?: string;
	note?: string;
	syncState: SyncState;
}

export type NewEvacuationEvent = Pick<
	EvacuationEvent,
	'id' | 'locationId' | 'delta' | 'capturedAt' | 'note'
>;

export type LocationState =
	| 'belum_dicek'
	| 'sedang_dievakuasi'
	| 'sudah_kosong'
	| 'butuh_bantuan';

export interface LocationStatus {
	locationId: string;
	status: LocationState;
	updatedBy: string;
	updatedAt: string;
	/** Dua petugas mengirim status berbeda dalam selang pendek. */
	conflict?: boolean;
}

export type ReceiptState = 'terkirim' | 'terbaca' | 'diterima';

export interface Assignment {
	id: string;
	userId: string;
	locationIds: string[];
	state: ReceiptState;
	sentAt: string;
	ackAt?: string;
}

export interface Instruction {
	id: string;
	toUserIds: string[];
	text: string;
	/** Pada respons untuk petugas: keadaan milik petugas itu. Untuk operator: yang paling tertinggal. */
	state: ReceiptState;
	sentAt: string;
}

export type ReportState = 'menunggu_sinyal' | 'terkirim' | 'diterima' | 'ditolak';

/** Antrean laporan di perangkat warga. TANPA nama, nomor, foto, atau berkas. */
export interface CitizenReport extends LatLng {
	localId: string;
	hambatanKind: HambatanKind;
	note?: string;
	capturedAt: string;
	state: ReportState;
	expiresAt?: string;
}

export type NewCitizenReport = Pick<
	CitizenReport,
	'localId' | 'hambatanKind' | 'lat' | 'lng' | 'note' | 'capturedAt'
> & {
	/** Bukti dari `verifyHuman()`, dibuat saat pengiriman. */
	humanToken?: string;
};

export type ReportReceipt = Pick<CitizenReport, 'localId' | 'state' | 'expiresAt'>;

export interface PresenceInfo {
	userId: string;
	name?: string;
	lastSyncAt: string;
	online: boolean;
}

export interface AuditLog {
	id: string;
	actorId: string;
	action: string;
	targetType:
		| 'titik'
		| 'evakuasi'
		| 'status-lokasi'
		| 'penugasan'
		| 'instruksi'
		| 'akun'
		| 'pengaturan';
	targetId: string;
	at: string;
}

export type AccountState = 'menunggu' | 'aktif' | 'nonaktif';

/** Akun petugas seperlunya saja: tanpa nomor, alamat, atau kata sandi. */
export interface OfficerAccount {
	userId: string;
	name: string;
	state: AccountState;
	/** Wilayah tugas, teks bebas. */
	area?: string;
	createdAt: string;
	lastSyncAt?: string;
	online: boolean;
}

export interface AccountPatch {
	/** 'aktif' juga berarti menyetujui akun yang menunggu. */
	state?: 'aktif' | 'nonaktif';
	area?: string;
}

export interface OperatorSettings {
	/** Lokasi tanpa pembaruan lebih lama dari ini masuk "Perlu tindakan". */
	staleMinutes: number;
	/** Masa berlaku laporan hambatan yang disetujui. */
	reportHours: number;
	/** Wilayah atau gunung aktif. */
	area: string;
}

export interface SyncQuery {
	/** `serverTime` dari respons sebelumnya. */
	since?: string;
	/** `etag` dari respons sebelumnya (If-None-Match). */
	etag?: string;
}

export interface SyncResult<T> {
	items: T[];
	/** Titik yang tidak lagi boleh terlihat; hapus dari cache. */
	removedIds: string[];
	serverTime: string;
	etag: string;
	/** Setara 304: tidak ada perubahan, `items` kosong. */
	notModified: boolean;
}

/** Kontrak yang harus dipenuhi mock maupun backend. */
export interface PanduApi {
	/** `role` hanya meminta tampilan; server WAJIB memeriksanya terhadap sesi. */
	listPoints(role: Role, query?: SyncQuery): Promise<SyncResult<MapPoint>>;
	/** Petugas: berstatus 'menunggu'. Operator: langsung 'aktif'. Idempoten menurut `id`. */
	createPoint(point: NewPoint): Promise<MapPoint>;
	/** Usulan petugas; masuk antrean verifikasi yang sama dengan laporan. */
	proposePointChange(proposal: NewPointProposal): Promise<MapPoint>;
	/** Operator: semua isian. Petugas: hanya kapasitas/keterisian posko. */
	updatePoint(id: string, patch: PointPatch, ifVersion: number): Promise<MapPoint>;
	verifyPoint(id: string, action: VerifyAction, options: VerifyOptions): Promise<MapPoint>;
	/** Hapus lunak, khusus operator. */
	archivePoint(id: string, ifVersion: number): Promise<MapPoint>;
	/** Tanpa login. Idempoten menurut `localId`. */
	submitCitizenReport(report: NewCitizenReport): Promise<ReportReceipt>;
	listMyReports(localIds: string[]): Promise<ReportReceipt[]>;
	addEvacuationEvent(event: NewEvacuationEvent): Promise<EvacuationEvent>;
	listEvacuationEvents(query?: SyncQuery): Promise<SyncResult<EvacuationEvent>>;
	setLocationStatus(
		locationId: string,
		status: LocationState,
		capturedAt: string
	): Promise<LocationStatus>;
	listLocationStatuses(query?: SyncQuery): Promise<SyncResult<LocationStatus>>;
	listPresence(): Promise<PresenceInfo[]>;
	sendHeartbeat(): Promise<void>;
	/** Petugas: miliknya saja. Operator: semua. */
	listAssignments(query?: SyncQuery): Promise<SyncResult<Assignment>>;
	createAssignment(userId: string, locationIds: string[]): Promise<Assignment>;
	ackAssignment(id: string, state: 'terbaca' | 'diterima'): Promise<Assignment>;
	listInstructions(query?: SyncQuery): Promise<SyncResult<Instruction>>;
	createInstruction(toUserIds: string[], text: string): Promise<Instruction>;
	ackInstruction(id: string, state: 'terbaca' | 'diterima'): Promise<Instruction>;
	listAuditLog(page?: number, search?: string): Promise<{ items: AuditLog[]; total: number }>;
	/** Khusus operator. */
	listAccounts(): Promise<OfficerAccount[]>;
	updateAccount(userId: string, patch: AccountPatch): Promise<OfficerAccount>;
	getSettings(): Promise<OperatorSettings>;
	saveSettings(settings: OperatorSettings): Promise<OperatorSettings>;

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
