import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** Alamat lama; halaman masuk kini satu untuk semua peran. */
export const load: PageLoad = () => {
	redirect(307, '/masuk');
};
