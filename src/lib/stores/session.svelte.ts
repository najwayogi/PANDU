/**
 * Sesi petugas di perangkat. Hanya berisi nama dan waktu habis, TANPA token atau kata sandi
 * (backend memakai cookie HttpOnly). Guard di frontend hanya untuk tampilan; backend WAJIB
 * memeriksa sesi di setiap permintaan.
 */
import { login, logout } from '#lib/api/client.ts';
import type { Session } from '#lib/api/types.ts';
import { readStorage, removeStorage, writeStorage } from '#lib/utils/storage.ts';

const KEY = 'pandu.sesi';

const isSession = (v: unknown): v is Session | null => {
	const s = v as Partial<Session> | null;
	return (
		!!s &&
		typeof s.username === 'string' &&
		typeof s.displayName === 'string' &&
		typeof s.expiresAt === 'string'
	);
};

class SessionStore {
	current = $state<Session | null>(readStorage(KEY, null, isSession));
	/** Sesi berakhir sendiri (bukan karena tombol keluar). */
	expired = $state(false);

	/** Sesi lama tanpa peran dianggap petugas. */
	get role() {
		return this.current?.role ?? 'petugas';
	}

	/** Halaman pertama setelah masuk. */
	get home() {
		return this.role === 'operator' ? '/operator/tindakan' : '/petugas/beranda';
	}

	/** Memeriksa masa berlaku; sesi kedaluwarsa langsung dibuang. */
	isValid(now = Date.now()): boolean {
		if (!this.current) return false;
		if (Date.parse(this.current.expiresAt) > now) return true;
		this.expire();
		return false;
	}

	async signIn(username: string, password: string) {
		const session = await login(username, password);
		this.expired = false;
		this.current = session;
		writeStorage(KEY, session);
	}

	async signOut() {
		this.#clear();
		try {
			await logout();
		} catch {
			// Offline: sesi di perangkat sudah dihapus; cookie server habis dengan sendirinya.
		}
	}

	expire() {
		if (!this.current) return;
		this.expired = true;
		this.#clear();
	}

	#clear() {
		this.current = null;
		removeStorage(KEY);
	}
}

export const session = new SessionStore();
