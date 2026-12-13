const dateTime = new Intl.DateTimeFormat('id-ID', {
	day: 'numeric',
	month: 'short',
	year: 'numeric',
	hour: '2-digit',
	minute: '2-digit',
	timeZone: 'Asia/Jakarta'
});

export function formatDateTime(iso: string): string {
	const date = new Date(iso);
	return Number.isNaN(date.getTime()) ? 'waktu tidak diketahui' : `${dateTime.format(date)} WIB`;
}

export function ageMinutes(iso: string, now = Date.now()): number {
	return Math.max(0, (now - new Date(iso).getTime()) / 60000);
}

/** Waktu yang tidak bisa dibaca dianggap kedaluwarsa (lebih aman). */
export function isStale(iso: string, staleMinutes: number, now = Date.now()): boolean {
	const age = ageMinutes(iso, now);
	return !Number.isFinite(age) || age > staleMinutes;
}

/** Sisa rentang waktu estimasi setelah dikurangi waktu yang sudah berlalu. */
export function remainingRange(
	minMinutes: number,
	maxMinutes: number,
	computedAt: string,
	now = Date.now()
): { min: number; max: number; passed: boolean } {
	const elapsed = ageMinutes(computedAt, now);
	const min = Math.max(0, Math.floor(minMinutes - elapsed));
	const max = Math.max(0, Math.ceil(maxMinutes - elapsed));
	return { min, max, passed: max === 0 };
}
