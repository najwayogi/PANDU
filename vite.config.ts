import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import Icons from 'unplugin-icons/vite';
import { defineConfig } from 'vite';

export default defineConfig({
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
