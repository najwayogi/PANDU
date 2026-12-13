/** Data layar warga, disimpan di perangkat agar tetap ada saat sinyal hilang. */
import { getImpactEstimate, getVolcanoStatus, listShelters, type ShelterInfo } from '#lib/api/client.ts';
import { ApiError, type ImpactEstimate, type VolcanoStatus } from '#lib/api/types.ts';
import { simulation } from '#lib/stores/simulasi.svelte.ts';
import { readStorage, writeStorage } from '#lib/utils/storage.ts';

interface CachedEstimate {
	areaId: string;
	value: ImpactEstimate | null;
	fetchedAt: string;
}

const isStatus = (v: unknown): v is VolcanoStatus | null => {
	const s = v as Partial<VolcanoStatus> | null;
	return (
		!!s &&
		[1, 2, 3, 4].includes(s.level as number) &&
		typeof s.name === 'string' &&
		typeof s.recommendation === 'string' &&
		typeof s.updatedAt === 'string'
	);
};
const isShelters = (v: unknown): v is ShelterInfo[] | null => Array.isArray(v);
const isEstimate = (v: unknown): v is CachedEstimate | null =>
	typeof v === 'object' && v !== null && 'areaId' in v && 'fetchedAt' in v;

const reason = (error: unknown) =>
	error instanceof ApiError ? error.message : 'Gagal memuat data.';

class WargaData {
	/** Data asli; selama simulasi tidak ditimpa, hanya ditutupi. */
	#status = $state<VolcanoStatus | null>(readStorage('pandu.cache.status', null, isStatus));
	statusError = $state('');
	statusLoading = $state(false);

	shelters = $state<ShelterInfo[] | null>(readStorage('pandu.cache.shelters', null, isShelters));
	sheltersError = $state('');

	#estimate = $state<CachedEstimate | null>(
		readStorage('pandu.cache.estimate', null, isEstimate)
	);
	estimateError = $state('');
	estimateLoading = $state(false);

	#area: string | null = null;

	get status() {
		return simulation.eruption?.status ?? this.#status;
	}

	get estimate(): CachedEstimate | null {
		const sim = simulation.eruption;
		if (!sim) return this.#estimate;
		return { areaId: this.#area ?? '', value: sim.estimate, fetchedAt: sim.status.updatedAt };
	}

	refresh(areaId: string | null) {
		void this.loadStatus();
		void this.#loadShelters();
		void this.#loadEstimate(areaId);
	}

	async loadStatus() {
		this.statusLoading = true;
		try {
			this.#status = await getVolcanoStatus();
			this.statusError = '';
			writeStorage('pandu.cache.status', this.#status);
		} catch (error) {
			this.statusError = reason(error);
		} finally {
			this.statusLoading = false;
		}
	}

	async #loadShelters() {
		try {
			this.shelters = await listShelters();
			this.sheltersError = '';
			writeStorage('pandu.cache.shelters', this.shelters);
		} catch (error) {
			this.sheltersError = reason(error);
		}
	}

	async #loadEstimate(areaId: string | null) {
		this.#area = areaId;
		// Estimasi desa lain tidak boleh tampil untuk desa ini.
		if (this.#estimate && this.#estimate.areaId !== areaId) this.#estimate = null;
		if (!areaId) return;

		this.estimateLoading = true;
		try {
			const value = await getImpactEstimate(areaId);
			if (this.#area !== areaId) return;
			this.#estimate = { areaId, value, fetchedAt: new Date().toISOString() };
			this.estimateError = '';
			writeStorage('pandu.cache.estimate', this.#estimate);
		} catch (error) {
			if (this.#area === areaId) this.estimateError = reason(error);
		} finally {
			if (this.#area === areaId) this.estimateLoading = false;
		}
	}
}

export const warga = new WargaData();
