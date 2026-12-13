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
