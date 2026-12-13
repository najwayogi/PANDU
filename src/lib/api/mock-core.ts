/** Bagian bersama "server" tiruan: skenario uji, jeda jaringan, dan sesi. */
import { readStorage } from '#lib/utils/storage.ts';
import { ApiError, type AlertLevel, type Role } from './types.ts';

/**
 * Skenario untuk menguji semua state. Atur di konsol browser, contoh:
 * localStorage.setItem('pandu.mock', '{"level":3,"estimate":"none","stale":true,"error":false}')
 */
export interface MockScenario {
	level: AlertLevel;
	estimate: 'active' | 'none';
	stale: boolean;
	error: boolean;
	sessionExpired: boolean;
	/** `false` = matikan simulasi perubahan masuk. */
	live?: boolean;
}

export const defaultScenario: MockScenario = {
	level: 2,
	estimate: 'active',
	stale: false,
	error: false,
	sessionExpired: false
};

export const isRecord = <T>(v: unknown): v is Record<string, T> =>
	typeof v === 'object' && v !== null;

export function scenario(): MockScenario {
	const saved = readStorage<Partial<MockScenario>>('pandu.mock', {}, isRecord<never>);
	const merged = { ...defaultScenario, ...saved };
	if (![1, 2, 3, 4].includes(merged.level)) merged.level = defaultScenario.level;
	return merged;
}

export const minutesAgo = (minutes: number) =>
	new Date(Date.now() - minutes * 60_000).toISOString();

/** `needsNetwork`: data gagal saat offline agar cache di perangkat bisa diuji. */
export async function respond<T>(value: () => T, needsNetwork = false): Promise<T> {
	await new Promise((resolve) => setTimeout(resolve, 250));
	const offline = needsNetwork && typeof navigator !== 'undefined' && navigator.onLine === false;
	if (offline || scenario().error) {
		throw new ApiError('network', 'Tidak bisa terhubung. Periksa sinyal Anda.');
	}
	return structuredClone(value());
}

export const SESSION_KEY = 'pandu.mock.session';

export interface Actor {
	userId: string;
	name: string;
	role: Exclude<Role, 'warga'>;
}

interface MockSession {
	officer: string;
	userId?: string;
	role?: Actor['role'];
	expiresAt: string;
}

const isSession = (v: unknown): v is MockSession | null =>
	typeof v === 'object' && v !== null && 'officer' in v && 'expiresAt' in v;

export function currentActor(): Actor | null {
	const session = readStorage<MockSession | null>(SESSION_KEY, null, isSession);
	if (!session || scenario().sessionExpired || Date.parse(session.expiresAt) <= Date.now()) {
		return null;
	}
	return {
		name: session.officer,
		userId: session.userId ?? session.officer.toLowerCase(),
		role: session.role ?? 'petugas'
	};
}

/** Meniru pemeriksaan sesi dan hak akses di backend. */
export function requireActor(role?: Actor['role']): Actor {
	const actor = currentActor();
	if (!actor) throw new ApiError('session-expired', 'Sesi habis. Silakan masuk lagi.');
	if (role && actor.role !== role) {
		throw new ApiError('forbidden', 'Anda tidak berhak melakukan ini.');
	}
	return actor;
}

/** Panggilan yang butuh jaringan dan sesi (petugas atau operator). */
export const guarded = <T>(value: (officer: string, actor: Actor) => T, role?: Actor['role']) =>
	respond(() => {
		const actor = requireActor(role);
		return value(actor.name, actor);
	}, true);
