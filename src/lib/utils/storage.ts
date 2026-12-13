/** localStorage bisa gagal (mode privat, kuota penuh, diblokir). Semua akses lewat sini. */
export function readStorage<T>(key: string, fallback: T, isValid: (v: unknown) => v is T): T {
	try {
		const raw = localStorage.getItem(key);
		if (raw === null) return fallback;
		const value: unknown = JSON.parse(raw);
		return isValid(value) ? value : fallback;
	} catch {
		return fallback;
	}
}

export function writeStorage(key: string, value: unknown): boolean {
	try {
		localStorage.setItem(key, JSON.stringify(value));
		return true;
	} catch {
		return false;
	}
}

export function removeStorage(key: string): void {
	try {
		localStorage.removeItem(key);
	} catch {
		// Tidak ada yang bisa dilakukan; aplikasi tetap berjalan.
	}
}
