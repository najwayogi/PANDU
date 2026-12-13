/**
 * Satu-satunya pintu data aplikasi. Komponen dan halaman mengimpor dari sini saja.
 * PUBLIC_USE_MOCK memilih mock atau backend internal.
 */
import { distanceKm } from '#lib/utils/geo.ts';
import { config } from './config.ts';
import { httpApi } from './http.ts';
import { subscribe } from './live.ts';
import { simulateIncoming } from './mock-lapangan.ts';
import { mockApi } from './mock.ts';
import type { LatLng, PanduApi, Shelter } from './types.ts';

const api: PanduApi = config.useMock ? mockApi : httpApi;

export const isMock = config.useMock;

/** Berlangganan perubahan; mengembalikan fungsi untuk berhenti. */
export const subscribeChanges = (onChange: () => void) =>
	subscribe(
		config.useMock
			? { onChange, beforePoll: simulateIncoming }
			: { onChange, streamUrl: `${config.apiBase}/stream` }
	);

export const {
	getVolcanoStatus,
	getImpactEstimate,
	login,
	logout,
	listEvacuationLocations,
	addEvacuationLocation,
	setEstimatedTotal,
	listEvacuationEntries,
	addEvacuationEntry,
	listFacilities,
	updateFacilityStatus,
	listPosts,
	savePost,
	listMessageTemplates,
	listPoints,
	createPoint,
	proposePointChange,
	updatePoint,
	verifyPoint,
	archivePoint,
	submitCitizenReport,
	listMyReports,
	addEvacuationEvent,
	listEvacuationEvents,
	setLocationStatus,
	listLocationStatuses,
	listPresence,
	sendHeartbeat,
	listAssignments,
	createAssignment,
	ackAssignment,
	listInstructions,
	createInstruction,
	ackInstruction,
	listAuditLog,
	listAccounts,
	updateAccount,
	getSettings,
	saveSettings
} = api;

export type ShelterInfo = Omit<Shelter, 'distanceKm'>;

export const listShelters = (): Promise<ShelterInfo[]> => api.listShelters();

/** Jarak dihitung di perangkat; posisi pengguna TIDAK pernah dikirim. */
export function rankShelters(shelters: ShelterInfo[], from: LatLng, limit = 3): Shelter[] {
	return shelters
		.map((shelter) => ({ ...shelter, distanceKm: distanceKm(from, shelter) }))
		.sort((a, b) => a.distanceKm - b.distanceKm)
		.slice(0, limit);
}

export async function getNearestShelters(from: LatLng, limit = 3): Promise<Shelter[]> {
	return rankShelters(await api.listShelters(), from, limit);
}

export interface RoadRoute {
	/** Pasangan [lng, lat]. */
	path: [number, number][];
	km: number;
	minutes: number;
	/** Zona KRB tertinggi yang dilewati; 0 = tidak ada. */
	krb: number;
	/** Posko yang dipilih server bila tujuan tidak disebut. */
	shelterId?: string;
}

/**
 * Rute jalan dari backend. `null` bila mode tiruan, offline, atau di luar cakupan peta jalan.
 * Posisi pengguna dibulatkan (±100 m) sebelum dikirim.
 */
/** Tanpa `to`, server memilih posko aman dengan rute terbaik. */
export async function getRoadRoute(from: LatLng, to?: LatLng): Promise<RoadRoute | null> {
	if (config.useMock) return null;
	const query =
		`from=${from.lat.toFixed(3)},${from.lng.toFixed(3)}` + (to ? `&to=${to.lat},${to.lng}` : '');
	try {
		const response = await fetch(`${config.apiBase}/route?${query}`, {
			signal: AbortSignal.timeout(10_000)
		});
		if (!response.ok) return null;
		const data = await response.json();
		return {
			path: data.geometry.coordinates,
			km: data.distance_km,
			minutes: data.duration_min,
			krb: data.krb.max_level,
			shelterId: data.shelter?.id
		};
	} catch {
		return null;
	}
}
