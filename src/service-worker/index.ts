import { version } from '$app/env';
import { assets, immutable, prerendered } from '$app/manifest';
import { self } from '$app/service-worker';

/**
 * Cache app shell: berkas hasil build, isi folder `static`, dan halaman pra-render.
 * Data (API, tile, situs lain) sengaja tidak di-cache di sini agar status lama tidak
 * tampil seolah-olah baru; data terakhir disimpan aplikasi beserta waktunya.
 */
const CACHE = `pandu-shell-${version}`;

// Path kosong berarti beranda `/`; tanpa './' ia terbaca sebagai alamat service worker ini.
const toPath = (path: string) => new URL(path || './', self.location.href).pathname;
const shell = new Set([...immutable, ...assets, ...prerendered].map((item) => toPath(item.path)));
/** Cadangan SPA untuk alamat yang tidak dipra-render (dibuat adapter-static). */
const fallback = toPath('200.html');

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches.open(CACHE).then(async (cache) => {
			await cache.addAll([...shell]);
			await cache.add(fallback).catch(() => {});
		})
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(
					keys
						.filter((key) => key.startsWith('pandu-shell-') && key !== CACHE)
						.map((key) => caches.delete(key))
				)
			)
			.then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', (event) => {
	const { request } = event;
	const url = new URL(request.url);
	if (request.method !== 'GET' || url.origin !== self.location.origin) return;

	if (request.mode === 'navigate') {
		// Halaman: jaringan dulu; bila putus, pakai salinan yang tersimpan.
		event.respondWith(
			fetch(request).catch(async () => {
				const cache = await caches.open(CACHE);
				const saved =
					(await cache.match(url.pathname)) ??
					(await cache.match(fallback)) ??
					(await cache.match(toPath('./')));
				return saved ?? Response.error();
			})
		);
	} else if (shell.has(url.pathname)) {
		// Berkas app shell: cache dulu.
		event.respondWith(
			caches
				.open(CACHE)
				.then((cache) => cache.match(url.pathname))
				.then((saved) => saved ?? fetch(request))
		);
	}
});

// TODO(Web Push): tambahkan listener `push` (tampilkan notifikasi status resmi) dan
// `notificationclick` (buka /beranda). Butuh kunci VAPID publik dan endpoint langganan di backend.

// TODO(cache tile peta): cache tile/PMTiles sektor tenggara di cache terpisah dengan batas ukuran
// dan masa berlaku, sesuai izin penyedia tile.
