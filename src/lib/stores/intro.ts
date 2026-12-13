import { readStorage, writeStorage } from '#lib/utils/storage.ts';

const KEY = 'pandu.intro';
const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';

/* Cadangan di memori: tanpa ini, penyimpanan yang diblokir membuat pengalihan berulang. */
let seenNow = false;

export function hasSeenIntro(): boolean {
	return seenNow || readStorage(KEY, false, isBoolean);
}

export function markIntroSeen(): void {
	seenNow = true;
	writeStorage(KEY, true);
}
