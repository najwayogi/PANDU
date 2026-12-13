import { redirect } from '@sveltejs/kit';
import { session } from '#lib/stores/session.svelte.ts';
import type { LayoutLoad } from './$types';

/** Guard hanya untuk tampilan; backend WAJIB memeriksa peran operator di setiap permintaan. */
export const load: LayoutLoad = () => {
	if (!session.isValid()) {
		redirect(307, session.expired ? '/masuk?sesi=habis' : '/masuk');
	}
	if (session.role !== 'operator') redirect(307, session.home);
};
