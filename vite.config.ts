import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import Icons from 'unplugin-icons/vite';
import { defineConfig } from 'vite';

declare const process: { env: Record<string, string | undefined> };

export default defineConfig({
	// Backend selamat-api diakses lewat origin yang sama, supaya cookie sesi HttpOnly berfungsi.
	// `vite preview` memakai pengaturan ini juga.
	server: {
		proxy: { '/api': { target: process.env.API_TARGET || 'http://localhost:3000', xfwd: true } }
	},
	plugins: [
		// SvelteKit 3: konfigurasi ditulis di sini (svelte.config.js tidak lagi dipakai).
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// Aplikasi statis (SPA). 200.html melayani semua rute yang tidak dipra-render.
			adapter: adapter({ fallback: '200.html' })
		}),
		// Ikon dibundel saat build sehingga tetap tampil offline.
		Icons({ compiler: 'svelte' })
	]
});
