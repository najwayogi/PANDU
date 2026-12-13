/**
 * Mode simulasi letusan. Hanya di memori perangkat ini: status Awas, posisi demo, dan rute aman.
 * Tidak pernah dikirim ke server, jadi pengguna lain tidak menerima alarm palsu.
 */
import { getRoadRoute, listShelters, type RoadRoute, type ShelterInfo } from '#lib/api/client.ts';
import { summit } from '#lib/data/peta-contoh.ts';
import { distanceKm } from '#lib/utils/geo.ts';
import { DEMO_POSITION, simulatedEruption } from '#lib/utils/simulasi.ts';

class Simulation {
	#startedAt = $state('');
	shelters = $state.raw<ShelterInfo[]>([]);
	/** Posko tujuan rute teraman. */
	target = $state.raw<ShelterInfo | null>(null);
	route = $state.raw<RoadRoute | null>(null);
	loading = $state(false);

	active = $derived(!!this.#startedAt);
	eruption = $derived(this.#startedAt ? simulatedEruption(this.#startedAt, summit) : null);

	/** Dipanggil dari ketukan pengguna (syarat browser untuk meminta izin notifikasi). */
	async start() {
		this.#startedAt = new Date().toISOString();
		this.loading = true;
		void notify();
		try {
			const [shelters, route] = await Promise.all([
				listShelters().catch(() => []),
				getRoadRoute(DEMO_POSITION)
			]);
			if (!this.active) return;
			this.shelters = shelters;
			this.route = route;
			// Tanpa rute jalan (offline/mode tiruan): posko terdekat menurut garis lurus.
			this.target =
				shelters.find((item) => item.id === route?.shelterId) ??
				[...shelters].sort(
					(a, b) => distanceKm(DEMO_POSITION, a) - distanceKm(DEMO_POSITION, b)
				)[0] ??
				null;
		} finally {
			this.loading = false;
		}
	}

	stop() {
		this.#startedAt = '';
		this.target = null;
		this.route = null;
		this.shelters = [];
	}
}

async function notify() {
	const title = 'SIMULASI: Gunung Semeru meletus';
	const options = {
		body: 'Status Awas. Buka PANDU untuk rute aman ke posko. Ini bukan kejadian nyata.',
		tag: 'pandu-simulasi'
	};
	try {
		if ((await Notification.requestPermission()) !== 'granted') return;
		// Android hanya mengizinkan notifikasi lewat service worker.
		const worker = await navigator.serviceWorker?.getRegistration();
		if (worker) await worker.showNotification(title, options);
		else new Notification(title, options);
	} catch {
		// Browser menolak atau tidak mendukung notifikasi: peringatan di layar tetap tampil.
	}
}

export const simulation = new Simulation();
