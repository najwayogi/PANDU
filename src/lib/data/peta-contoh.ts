/**
 * ILUSTRASI zona bahaya untuk pengembangan. BUKAN peta Kawasan Rawan Bencana resmi.
 * TODO(data): ganti dengan GeoJSON KRB resmi dari Badan Geologi.
 */
import type { KrbZone, LatLng } from '#lib/api/types.ts';

export const summit: LatLng = { lat: -8.108, lng: 112.922 };

/** Cincin [lng, lat]. */
export const rings: Record<KrbZone, [number, number][]> = {
	1: [
		[112.966, -8.164],
		[112.996, -8.188],
		[113.032, -8.2],
		[113.096, -8.214],
		[113.094, -8.227],
		[113.026, -8.213],
		[112.985, -8.2],
		[112.952, -8.174]
	],
	2: [
		[112.922, -8.036],
		[112.972, -8.058],
		[112.993, -8.108],
		[112.978, -8.15],
		[113.018, -8.19],
		[113.008, -8.212],
		[112.962, -8.205],
		[112.922, -8.18],
		[112.874, -8.158],
		[112.851, -8.108],
		[112.872, -8.058]
	],
	3: [
		[112.922, -8.068],
		[112.95, -8.08],
		[112.962, -8.108],
		[112.952, -8.134],
		[112.966, -8.19],
		[112.95, -8.201],
		[112.93, -8.156],
		[112.894, -8.136],
		[112.882, -8.108],
		[112.894, -8.08]
	]
};

export const krbLabels: Record<KrbZone, string> = { 3: 'KRB III', 2: 'KRB II', 1: 'KRB I' };

export const zoneGeoJson = {
	type: 'FeatureCollection' as const,
	features: ([1, 2, 3] as KrbZone[]).map((krb) => ({
		type: 'Feature' as const,
		properties: { krb },
		geometry: { type: 'Polygon' as const, coordinates: [[...rings[krb], rings[krb][0]]] }
	}))
};
