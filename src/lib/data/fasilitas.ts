import type { Component } from 'svelte';
import type { FacilityStatus, FacilityType } from '#lib/api/types.ts';
import Hospital from '~icons/lucide/hospital';
import School from '~icons/lucide/school';
import Users from '~icons/lucide/users';

type Icon = Component<{ width?: string; height?: string; 'aria-hidden'?: 'true' }>;

export const facilityTypes: Record<FacilityType, { label: string; icon: Icon }> = {
	faskes: { label: 'Fasilitas kesehatan', icon: Hospital as Icon },
	sekolah: { label: 'Sekolah', icon: School as Icon },
	'titik-kumpul': { label: 'Tempat berkumpul', icon: Users as Icon }
};

export const facilityStatusLabels: Record<FacilityStatus, string> = {
	'belum-dicek': 'Belum dicek',
	'sedang-dievakuasi': 'Sedang dievakuasi',
	'sudah-kosong': 'Sudah kosong',
	'butuh-bantuan': 'Butuh bantuan'
};
