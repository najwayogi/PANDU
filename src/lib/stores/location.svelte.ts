/**
 * Lokasi pengguna. Koordinat GPS tidak disimpan; hanya untuk rute jalan dikirim dalam bentuk
 * perkiraan (lihat getRoadRoute).
 * Hanya pilihan desa manual yang disimpan.
 */
import type { LatLng } from '#lib/api/types.ts';
import { desaList } from '#lib/data/desa.ts';
import { simulation } from '#lib/stores/simulasi.svelte.ts';
import { distanceKm } from '#lib/utils/geo.ts';
import { DEMO_POSITION } from '#lib/utils/simulasi.ts';
import { readStorage, writeStorage } from '#lib/utils/storage.ts';

const KEY = 'pandu.lokasi';
/** Asumsi: di luar jarak ini dari desa terdekat, estimasi tidak ditampilkan. */
const COVERAGE_KM = 40;

interface Saved {
	mode: 'gps' | 'manual';
	desaId: string;
}
const isSaved = (v: unknown): v is Saved =>
	typeof v === 'object' && v !== null && 'mode' in v && 'desaId' in v;

export type GpsStatus = 'idle' | 'locating' | 'ok' | 'denied' | 'unavailable';

class LocationStore {
	mode = $state<'gps' | 'manual'>('gps');
	desaId = $state('');
	#gps = $state<(LatLng & { accuracy: number }) | null>(null);
	gpsStatus = $state<GpsStatus>('idle');
	pickerOpen = $state(false);
	/** Permintaan GPS terbaru; jawaban dari permintaan lama diabaikan. */
	#request = 0;

	desa = $derived(desaList.find((item) => item.id === this.desaId) ?? null);
	position: LatLng | null = $derived(
		simulation.active ? DEMO_POSITION : this.mode === 'manual' ? this.desa : this.#gps
	);
	nearest = $derived.by(() => {
		const from = this.position;
		if (!from) return null;
		return [...desaList].sort((a, b) => distanceKm(from, a) - distanceKm(from, b))[0] ?? null;
	});
	outOfArea = $derived(
		!!this.position && !!this.nearest && distanceKm(this.position, this.nearest) > COVERAGE_KM
	);
	/** Hanya id desa ini yang boleh dikirim ke server untuk estimasi. */
	areaId = $derived(this.position && !this.outOfArea ? (this.nearest?.id ?? null) : null);
	label = $derived(!this.position ? '' : this.outOfArea ? 'Di luar area' : (this.nearest?.name ?? ''));
	message = $derived(
		this.gpsStatus === 'denied'
			? 'Izin lokasi ditolak. Izinkan lewat pengaturan browser, atau pilih desa manual.'
			: this.gpsStatus === 'unavailable'
				? 'Posisi belum bisa didapat. Coba di tempat terbuka, atau pilih desa manual.'
				: ''
	);

	/** Selama simulasi, posisi asli tidak dipakai di mana pun. */
	get gps() {
		return simulation.active ? { ...DEMO_POSITION, accuracy: 10 } : this.#gps;
	}

	constructor() {
		const saved = readStorage<Saved>(KEY, { mode: 'gps', desaId: '' }, isSaved);
		if (saved.mode === 'manual' && desaList.some((item) => item.id === saved.desaId)) {
			this.mode = 'manual';
			this.desaId = saved.desaId;
		}
	}

	/**
	 * Ambil posisi satu kali (hemat baterai, tidak dipantau terus). Aman dipanggil berkali-kali.
	 * GPS tetap bekerja tanpa internet.
	 */
	start() {
		if (this.mode !== 'gps' || this.#gps || this.gpsStatus === 'locating') return;
		this.#locate();
	}

	/** Dipanggil oleh tombol: selalu mengambil posisi terbaru. */
	useGps() {
		if (simulation.active) return;
		this.mode = 'gps';
		this.#save();
		this.#locate();
	}

	chooseDesa(id: string) {
		if (!desaList.some((item) => item.id === id)) return;
		this.#request++;
		this.#gps = null;
		this.gpsStatus = 'idle';
		this.desaId = id;
		this.mode = 'manual';
		this.#save();
	}

	#locate() {
		if (!('geolocation' in navigator)) {
			this.gpsStatus = 'unavailable';
			return;
		}
		const request = ++this.#request;
		this.gpsStatus = 'locating';
		navigator.geolocation.getCurrentPosition(
			({ coords }) => {
				if (request !== this.#request) return;
				this.#gps = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy };
				this.gpsStatus = 'ok';
			},
			(error) => {
				if (request !== this.#request) return;
				if (error.code === error.PERMISSION_DENIED) {
					this.#gps = null;
					this.gpsStatus = 'denied';
				} else {
					this.gpsStatus = this.#gps ? 'ok' : 'unavailable';
				}
			},
			{ enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 }
		);
	}

	#save() {
		writeStorage(KEY, { mode: this.mode, desaId: this.desaId });
	}
}

export const location = new LocationStore();
