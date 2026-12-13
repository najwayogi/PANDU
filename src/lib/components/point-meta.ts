import type { MapPoint, PointSource, PointStatus, PointType } from '#lib/api/types.ts';
import { formatDateTime } from '#lib/utils/time.ts';
import Construction from '~icons/lucide/construction';
import House from '~icons/lucide/house';
import OctagonAlert from '~icons/lucide/octagon-alert';
import Tent from '~icons/lucide/tent';

export const typeLabels: Record<PointType, string> = {
	posko: 'Posko',
	desa: 'Desa',
	area_kritis: 'Area kritis',
	hambatan: 'Hambatan'
};
export const typeIcons = { posko: Tent, desa: House, area_kritis: OctagonAlert, hambatan: Construction };
export const sourceLabels: Record<PointSource, string> = {
	warga: 'Warga',
	petugas: 'Petugas',
	operator: 'Operator',
	sms: 'SMS'
};
export const statusLabels: Record<PointStatus, string> = {
	menunggu: 'Belum diverifikasi',
	aktif: 'Aktif',
	ditolak: 'Ditolak',
	arsip: 'Diarsipkan'
};

/** Label wajib untuk data laporan yang tampil ke warga. */
export const fieldDataLabel = (point: MapPoint) =>
	`Data lapangan, diverifikasi ${formatDateTime(point.verifiedAt ?? point.updatedAt)}, bukan data resmi`;

export function pointTitle(point: MapPoint): string {
	const prefix = point.proposal ? `Usul ${point.proposal.action}: ` : '';
	return `${prefix}${typeLabels[point.type]}: ${point.name}`;
}

/** Penanda untuk MapView. */
export function toMarker(point: MapPoint, onclick?: () => void) {
	const pending = point.syncState === 'pending';
	const waiting = point.status === 'menunggu';
	return {
		id: point.id,
		lat: point.lat,
		lng: point.lng,
		kind: waiting || pending ? ('menunggu' as const) : ('data' as const),
		icon: typeIcons[point.type],
		label: `${pointTitle(point)}${waiting ? ' (belum diverifikasi)' : ''}${pending ? ' (belum tersinkron)' : ''}`,
		onclick
	};
}

export const toArea = (point: MapPoint) => ({
	lat: point.lat,
	lng: point.lng,
	radiusM: point.radiusM ?? 0
});
