/** Satu-satunya cara menghitung angka evakuasi, dipakai HP petugas, dashboard, dan mock. */
import type { EvacuationEvent } from '#lib/api/types.ts';

type Counted = Pick<EvacuationEvent, 'id' | 'locationId' | 'delta' | 'byUserId'>;

/** Event dengan `id` sama (kiriman ulang atau antrean + server) hanya dihitung sekali. */
function unique<T extends Counted>(events: T[]): T[] {
	return [...new Map(events.map((event) => [event.id, event])).values()];
}

function sumBy(events: Counted[], key: (event: Counted) => string): Map<string, number> {
	const totals = new Map<string, number>();
	for (const event of unique(events)) {
		totals.set(key(event), (totals.get(key(event)) ?? 0) + event.delta);
	}
	return totals;
}

export const totalsByLocation = (events: Counted[]) => sumBy(events, (e) => e.locationId);
export const totalsByUser = (events: Counted[]) => sumBy(events, (e) => e.byUserId);
export const totalFor = (events: Counted[], locationId: string) =>
	totalsByLocation(events).get(locationId) ?? 0;

/** 0–1 untuk ProgressRing; `null` bila perkiraan total belum diisi (tampilkan jumlah saja). */
export function progress(evacuated: number, estimatedTotal?: number): number | null {
	if (!estimatedTotal || estimatedTotal <= 0) return null;
	return Math.min(1, Math.max(0, evacuated / estimatedTotal));
}
