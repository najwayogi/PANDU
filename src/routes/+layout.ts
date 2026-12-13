import { redirect } from '@sveltejs/kit';
import { hasSeenIntro } from '#lib/stores/intro.ts';
import type { LayoutLoad } from './$types';

// SPA murni: data diambil di perangkat.
export const ssr = false;
export const prerender = true;

export const load: LayoutLoad = ({ url }) => {
	const exempt = url.pathname === '/intro';
	if (!exempt && !hasSeenIntro()) redirect(307, '/intro');
};
