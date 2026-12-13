import type { LatLng } from '#lib/api/types.ts';

export interface Desa extends LatLng {
	id: string;
	name: string;
	district: string;
}

/**
 * [Contoh] Daftar desa untuk pilihan lokasi manual (tersimpan di perangkat, tersedia offline).
 * TODO(data): ganti dengan nama dan titik pusat desa resmi yang sudah divalidasi BPBD.
 */
export const desaList: Desa[] = [
	{ id: 'desa-1', name: '[Nama Desa 1]', district: 'Pronojiwo', lat: -8.205, lng: 112.935 },
	{ id: 'desa-2', name: '[Nama Desa 2]', district: 'Pronojiwo', lat: -8.225, lng: 112.95 },
	{ id: 'desa-3', name: '[Nama Desa 3]', district: 'Candipuro', lat: -8.19, lng: 113.03 },
	{ id: 'desa-4', name: '[Nama Desa 4]', district: 'Candipuro', lat: -8.21, lng: 113.045 },
	{ id: 'desa-5', name: '[Nama Desa 5]', district: 'Pasirian', lat: -8.22, lng: 113.1 },
	{ id: 'desa-6', name: '[Nama Desa 6]', district: 'Pasirian', lat: -8.245, lng: 113.115 }
];
