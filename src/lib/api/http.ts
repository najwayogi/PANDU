import { config } from './config.ts';
import { ApiError, type PanduApi } from './types.ts';

const TIMEOUT_MS = 10_000;

/**
 * Klien backend internal. TIDAK PERNAH memanggil MAGMA langsung.
 * TODO(backend): sesuaikan path dan bentuk respons dengan kontrak backend.
 * Sesi petugas memakai cookie HttpOnly dari backend, jadi tidak ada token di JavaScript.
 */
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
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
	if (!response.ok) {
		throw new ApiError('server', 'Server sedang bermasalah. Coba lagi nanti.');
	}
	if (response.status === 204) return undefined as T;
	try {
		return (await response.json()) as T;
	} catch {
		throw new ApiError('server', 'Data dari server tidak bisa dibaca.');
	}
}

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
	listMessageTemplates: () => request('/message-templates')
};
