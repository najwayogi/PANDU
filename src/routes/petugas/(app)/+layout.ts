import { redirect } from '@sveltejs/kit';
import { session } from '#lib/stores/session.svelte.ts';
import type { LayoutLoad } from './$types';

/** Guard: tidak ada halaman petugas tanpa sesi. Backend tetap wajib memeriksa sendiri. */
export const load: LayoutLoad = () => {
	if (!session.isValid()) {
		redirect(307, session.expired ? '/masuk?sesi=habis' : '/masuk');
	}
	if (session.role === 'operator') redirect(307, session.home);
};
