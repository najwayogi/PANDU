import { config } from './config.ts';
import { ApiError, type PanduApi, type SyncQuery, type SyncResult } from './types.ts';

const TIMEOUT_MS = 10_000;

/**
 * Klien backend internal. TIDAK PERNAH memanggil MAGMA langsung.
 * TODO(backend): sesuaikan path dan bentuk respons dengan kontrak backend.
 * Sesi petugas memakai cookie HttpOnly dari backend, jadi tidak ada token di JavaScript.
 */
async function send(path: string, init: RequestInit = {}): Promise<Response> {
	let response: Response;
	try {
		response = await fetch(`${config.apiBase}${path}`, {
			...init,
			credentials: 'include',
			headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...init.headers },
			signal: AbortSignal.timeout(TIMEOUT_MS)
		});
	} catch {
		throw new ApiError('network', 'Tidak bisa terhubung. Periksa sinyal Anda.');
	}

	if (response.status === 401) {
		throw new ApiError('session-expired', 'Sesi habis. Silakan masuk lagi.');
	}
	const known = {
		403: ['forbidden', 'Anda tidak berhak melakukan ini.'],
		404: ['not-found', 'Data tidak ditemukan.'],
		409: ['conflict', 'Data sudah berubah, muat ulang.'],
		422: ['invalid-input', 'Data tidak lengkap atau tidak sah.'],
		429: ['rate-limited', 'Terlalu banyak kiriman. Coba lagi beberapa saat.']
	} as const;
	if (response.status in known) {
		const [code, message] = known[response.status as keyof typeof known];
		throw new ApiError(code, message);
	}
	if (!response.ok && response.status !== 304) {
		throw new ApiError('server', 'Server sedang bermasalah. Coba lagi nanti.');
	}
	return response;
}

async function read<T>(response: Response): Promise<T> {
	if (response.status === 204) return undefined as T;
	try {
		return (await response.json()) as T;
	} catch {
		throw new ApiError('server', 'Data dari server tidak bisa dibaca.');
	}
}

const request = async <T>(path: string, init?: RequestInit) => read<T>(await send(path, init));

/** Data yang sering berubah: parameter `since` dan If-None-Match (304). */
async function sync<T>(path: string, query: SyncQuery = {}): Promise<SyncResult<T>> {
	const url = new URL(path, 'http://x');
	if (query.since) url.searchParams.set('since', query.since);
	const response = await send(`${url.pathname}${url.search}`, {
		headers: query.etag ? { 'If-None-Match': query.etag } : {}
	});
	if (response.status === 304) {
		return {
			items: [],
			removedIds: [],
			serverTime: query.since ?? '',
			etag: query.etag ?? '',
			notModified: true
		};
	}
	const data = await read<Pick<SyncResult<T>, 'items' | 'removedIds' | 'serverTime'>>(response);
	return { ...data, etag: response.headers.get('ETag') ?? '', notModified: false };
}

const post = <T>(path: string, value: unknown) =>
	request<T>(path, { method: 'POST', body: body(value) });
const sendPatch = <T>(path: string, value: unknown) =>
	request<T>(path, { method: 'PATCH', body: body(value) });

const body = (value: unknown) => JSON.stringify(value);
const id = encodeURIComponent;

export const httpApi: PanduApi = {
	getVolcanoStatus: () => request('/status'),
	getImpactEstimate: (areaId) => request(`/impact-estimate?area=${id(areaId)}`),
	listShelters: () => request('/shelters'),
	async login(username, password) {
		try {
			return await request('/auth/login', { method: 'POST', body: body({ username, password }) });
		} catch (error) {
			// Di layar masuk, 401 berarti kredensial salah, bukan sesi habis.
			if (error instanceof ApiError && error.code === 'session-expired') {
				throw new ApiError('invalid-credentials', 'Nama pengguna atau kata sandi salah.');
			}
			// TODO(backend): petakan respons "akun menunggu persetujuan" ke 'pending-approval'.
			throw error;
		}
	},
	logout: () => request('/auth/logout', { method: 'POST' }),
	listEvacuationLocations: () => request('/evacuation/locations'),
	addEvacuationLocation: (location) =>
		request('/evacuation/locations', { method: 'POST', body: body(location) }),
	setEstimatedTotal: (locationId, total) =>
		request(`/evacuation/locations/${id(locationId)}`, {
			method: 'PATCH',
			body: body({ estimatedTotal: total })
		}),
	listEvacuationEntries: () => request('/evacuation/entries'),
	addEvacuationEntry: (entry) =>
		request('/evacuation/entries', { method: 'POST', body: body(entry) }),
	listFacilities: () => request('/facilities'),
	updateFacilityStatus: (facilityId, status, changedAt) =>
		request(`/facilities/${id(facilityId)}`, { method: 'PATCH', body: body({ status, changedAt }) }),
	listPosts: () => request('/posts'),
	savePost: (postId, changes, changedAt) =>
		request(`/posts/${id(postId)}`, { method: 'PUT', body: body({ ...changes, changedAt }) }),
	listMessageTemplates: () => request('/message-templates'),

	listPoints: (role, query) => sync(`/points?view=${role}`, query),
	createPoint: (point) => post('/points', point),
	proposePointChange: (proposal) => post('/points/proposals', proposal),
	updatePoint: (pointId, patch, ifVersion) =>
		sendPatch(`/points/${id(pointId)}`, { patch, ifVersion }),
	verifyPoint: (pointId, action, options) =>
		post(`/points/${id(pointId)}/verify`, { action, ...options }),
	archivePoint: (pointId, ifVersion) => post(`/points/${id(pointId)}/archive`, { ifVersion }),
	submitCitizenReport: (report) => post('/reports', report),
	listMyReports: (localIds) => post('/reports/status', { localIds }),
	addEvacuationEvent: (event) => post('/evacuation/events', event),
	listEvacuationEvents: (query) => sync('/evacuation/events', query),
	setLocationStatus: (locationId, status, capturedAt) =>
		request(`/locations/${id(locationId)}/status`, {
			method: 'PUT',
			body: body({ status, capturedAt })
		}),
	listLocationStatuses: (query) => sync('/locations/status', query),
	listPresence: () => request('/presence'),
	sendHeartbeat: () => request('/presence/heartbeat', { method: 'POST' }),
	listAssignments: (query) => sync('/assignments', query),
	createAssignment: (userId, locationIds) => post('/assignments', { userId, locationIds }),
	ackAssignment: (assignmentId, state) =>
		post(`/assignments/${id(assignmentId)}/ack`, { state }),
	listInstructions: (query) => sync('/instructions', query),
	createInstruction: (toUserIds, text) => post('/instructions', { toUserIds, text }),
	ackInstruction: (instructionId, state) =>
		post(`/instructions/${id(instructionId)}/ack`, { state }),
	listAuditLog: (page = 1, search = '') => request(`/audit?page=${page}&q=${id(search)}`),
	// TODO(backend): keempatnya hanya untuk peran operator.
	listAccounts: () => request('/accounts'),
	updateAccount: (userId, patch) => sendPatch(`/accounts/${id(userId)}`, patch),
	getSettings: () => request('/settings'),
	saveSettings: (settings) => request('/settings', { method: 'PUT', body: body(settings) })
};
