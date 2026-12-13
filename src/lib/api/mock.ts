/**
 * DATA CONTOH. Bukan status, lokasi, atau angka sebenarnya.
 * Tidak ada statistik, data korban, atau kondisi gunung nyata di sini.
 */
import { readStorage, removeStorage, writeStorage } from '#lib/utils/storage.ts';
import {
	SESSION_KEY,
	guarded,
	isRecord,
	minutesAgo,
	respond,
	scenario
} from './mock-core.ts';
import { fieldMock } from './mock-lapangan.ts';
import {
	ApiError,
	type AlertLevel,
	type EvacuationLocation,
	type EvacuationLogEntry,
	type EvacuationPost,
	type FacilityCheck,
	type MessageTemplate,
	type PanduApi,
	type Shelter
} from './types.ts';

export type { MockScenario } from './mock-core.ts';
export { defaultScenario } from './mock-core.ts';

const levelNames: Record<AlertLevel, string> = {
	1: 'Normal',
	2: 'Waspada',
	3: 'Siaga',
	4: 'Awas'
};

/* Koordinat hanya perkiraan sekitar kecamatan, untuk menguji peta dan jarak. */
const shelters: Omit<Shelter, 'distanceKm'>[] = [
	{ id: 'pos-a', name: ' [Nama Posko A] — Pronojiwo', lat: -8.222, lng: 112.938 },
	{ id: 'pos-b', name: ' [Nama Posko B] — Candipuro', lat: -8.183, lng: 113.055 },
	{ id: 'pos-c', name: ' [Nama Posko C] — Pasirian', lat: -8.231, lng: 113.112 }
];

const facilities: FacilityCheck[] = [
	{ id: 'fas-1', name: '[Nama Puskesmas]', type: 'faskes', status: 'belum-dicek', lat: -8.214, lng: 112.945 },
	{ id: 'fas-2', name: '[Nama Sekolah]', type: 'sekolah', status: 'belum-dicek', lat: -8.199, lng: 113.02 },
	{ id: 'fas-3', name: '[Nama Titik Kumpul]', type: 'titik-kumpul', status: 'belum-dicek', lat: -8.22, lng: 113.09 }
];

const templates: MessageTemplate[] = [
	{ id: 'kenaikan-status', title: 'Kenaikan status', body: 'Informasi untuk warga: status Gunung Semeru berubah. Tetap tenang dan ikuti arahan petugas.' },
	{ id: 'evakuasi-dimulai', title: 'Evakuasi dimulai', body: 'Evakuasi dimulai di [Nama Desa]. Segera menuju [Nama Posko] lewat jalur yang ditunjukkan petugas.' },
	{ id: 'update-progres', title: 'Update progres', body: 'Perkembangan evakuasi [Nama Desa]: [n] jiwa sudah dievakuasi.' },
	{ id: 'abu-vulkanik', title: 'Himbauan abu vulkanik', body: 'Gunakan masker atau kain penutup hidung dan mulut, lindungi mata, dan kurangi berada di luar rumah.' }
];

/* "Server" tiruan: disimpan di localStorage agar tetap ada setelah dimuat ulang. */
const ENTRIES_KEY = 'pandu.mock.entries';
const LOCATIONS_KEY = 'pandu.mock.locations';
const POSTS_KEY = 'pandu.mock.posts';
const FACILITIES_KEY = 'pandu.mock.facilities';
type FacilityState = Pick<FacilityCheck, 'status' | 'updatedAt' | 'updatedBy'>;
const isArray = (v: unknown): v is EvacuationLogEntry[] => Array.isArray(v);
const readEntries = () => readStorage<EvacuationLogEntry[]>(ENTRIES_KEY, [], isArray);
const isLocations = (v: unknown): v is EvacuationLocation[] => Array.isArray(v);
const readLocations = () => readStorage<EvacuationLocation[]>(LOCATIONS_KEY, [], isLocations);
const isCount = (n: number) => Number.isInteger(n) && n >= 1 && n <= 100_000;
const readFacilities = () => {
	const saved = readStorage<Record<string, FacilityState>>(FACILITIES_KEY, {}, isRecord);
	return facilities.map((facility) => ({ ...facility, ...saved[facility.id] }));
};

const readSavedPosts = () =>
	readStorage<Record<string, EvacuationPost>>(POSTS_KEY, {}, isRecord);
/** Pos contoh (juga dilihat warga) ditambah pos buatan petugas. */
function readPosts(): EvacuationPost[] {
	const saved = readSavedPosts();
	const seeded = shelters.map(({ id, name }) => saved[id] ?? { id, name, occupancy: 0 });
	const added = Object.values(saved).filter((post) => !shelters.some((item) => item.id === post.id));
	return [...seeded, ...added];
}

export const mockApi: PanduApi = {
	getVolcanoStatus: () =>
		respond(() => {
			const { level, stale } = scenario();
			return {
				level,
				name: levelNames[level],
				recommendation: 'Teks rekomendasi resmi untuk level ini akan tampil di sini.',
				updatedAt: minutesAgo(stale ? 60 * 24 : 5),
				source: 'MAGMA Indonesia' as const
			};
		}, true),

	getImpactEstimate: () =>
		respond(() => {
			const { estimate, stale } = scenario();
			if (estimate === 'none') return null;
			return {
				minMinutes: 30,
				maxMinutes: 45,
				scope: 'lava-lahar' as const,
				computedAt: minutesAgo(stale ? 60 * 24 : 2)
			};
		}, true),

	listShelters: () =>
		respond(() => {
			const saved = readSavedPosts();
			return shelters.map((shelter) => ({ ...shelter, ...saved[shelter.id] }));
		}, true),

	/* Autentikasi TIRUAN: tidak ada akun atau kata sandi yang disimpan di kode. */
	login: (username, password) =>
		respond(() => {
			const name = username.trim();
			if (!name || password.length < 8) {
				throw new ApiError('invalid-credentials', 'Nama pengguna atau kata sandi salah.');
			}
			if (name.toLowerCase() === 'menunggu') {
				throw new ApiError('pending-approval', 'Akun Anda menunggu persetujuan.');
			}
			const session = {
				// Aturan TIRUAN: nama berawalan "operator" masuk sebagai operator.
				role: name.toLowerCase().startsWith('operator') ? ('operator' as const) : ('petugas' as const),
				username: name,
				displayName: `${name}`,
				expiresAt: minutesAgo(-60 * 8)
			};
			writeStorage(SESSION_KEY, {
				officer: session.displayName,
				userId: name.toLowerCase(),
				role: session.role,
				expiresAt: session.expiresAt
			});
			return session;
		}, true),
	logout: () => respond(() => removeStorage(SESSION_KEY), true),

	listEvacuationLocations: () => guarded(readLocations),
	addEvacuationLocation: ({ id, name, krb, estimatedTotal }) =>
		guarded(() => {
			const clean = name.trim();
			if (!clean || clean.length > 60 || ![1, 2, 3].includes(krb) || !isCount(estimatedTotal)) {
				throw new ApiError('invalid-input', 'Data desa tidak lengkap atau tidak sah.');
			}
			const saved = readLocations();
			const existing = saved.find((item) => item.id === id);
			if (existing) return existing;
			const location: EvacuationLocation = { id, name: clean, krb, estimatedTotal };
			writeStorage(LOCATIONS_KEY, [...saved, location]);
			return location;
		}),
	setEstimatedTotal: (locationId, total) =>
		guarded(() => {
			const saved = readLocations();
			if (!saved.some((item) => item.id === locationId) || !isCount(total)) {
				throw new ApiError('invalid-input', 'Perkiraan jumlah warga tidak sah.');
			}
			writeStorage(
				LOCATIONS_KEY,
				saved.map((item) =>
					item.id === locationId ? { ...item, estimatedTotal: total } : item
				)
			);
		}),
	listPosts: () => guarded(readPosts),
	savePost: (id, changes, changedAt) =>
		guarded((officer) => {
			const existing = readPosts().find((post) => post.id === id);
			const post = {
				...(existing ?? { id, name: '', occupancy: 0 }),
				...changes,
				updatedAt: changedAt,
				updatedBy: officer
			};
			post.name = post.name.trim();
			const valid =
				post.name.length >= 2 &&
				post.name.length <= 60 &&
				(post.capacity === undefined ? !!existing : isCount(post.capacity)) &&
				(post.occupancy === 0 || isCount(post.occupancy));
			if (!valid) throw new ApiError('invalid-input', 'Data pos tidak lengkap atau tidak sah.');
			writeStorage(POSTS_KEY, { ...readSavedPosts(), [id]: post });
			return post;
		}),
	listEvacuationEntries: () => guarded(readEntries),
	addEvacuationEntry: ({ id, locationId, delta, createdAt, kind }) =>
		guarded((officer) => {
			const known = readLocations().some((item) => item.id === locationId);
			if (!known || !Number.isInteger(delta) || delta === 0) {
				throw new ApiError('invalid-input', 'Jumlah harus bilangan bulat dan bukan nol.');
			}
			const entries = readEntries();
			const existing = entries.find((entry) => entry.id === id);
			if (existing) return existing;
			const entry: EvacuationLogEntry = {
				id,
				locationId,
				delta,
				kind,
				createdAt,
				officer,
				syncStatus: 'synced'
			};
			writeStorage(ENTRIES_KEY, [...entries, entry]);
			return entry;
		}),

	listFacilities: () => guarded(readFacilities),
	updateFacilityStatus: (id, status, changedAt) =>
		guarded((officer) => {
			const facility = readFacilities().find((item) => item.id === id);
			if (!facility) throw new ApiError('invalid-input', 'Lokasi tidak ditemukan.');
			const state = { status, updatedBy: officer, updatedAt: changedAt };
			const saved = readStorage<Record<string, FacilityState>>(FACILITIES_KEY, {}, isRecord);
			writeStorage(FACILITIES_KEY, { ...saved, [id]: state });
			return { ...facility, ...state };
		}),

	listMessageTemplates: () => respond(() => templates),

	...fieldMock
};
