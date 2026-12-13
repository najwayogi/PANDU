import { defineEnvVars } from '@sveltejs/kit/env';

/**
 * Hanya variabel PUBLIC_ yang boleh ada di sini: nilainya ikut terbundel ke browser.
 * Jangan pernah menaruh token, kunci, atau kata sandi.
 */
export const variables = defineEnvVars({
	PUBLIC_USE_MOCK: {
		public: true,
		static: true,
		description: 'true = pakai data contoh di perangkat; false = panggil backend internal.',
		schema: (value) => value?.trim().toLowerCase() !== 'false'
	},
	PUBLIC_API_BASE: {
		public: true,
		static: true,
		description: 'URL dasar backend internal, contoh /api',
		schema: (value) => (value?.trim() || '/api').replace(/\/+$/, '')
	},
	PUBLIC_TILE_URL: {
		public: true,
		static: true,
		description: 'URL style MapLibre. Kosong = latar polos tanpa tile.',
		schema: (value) => value?.trim() ?? ''
	},
	PUBLIC_STALE_MINUTES: {
		public: true,
		static: true,
		description: 'Umur data (menit) sebelum dianggap kedaluwarsa.',
		schema: (value) => {
			const minutes = Number(value);
			return Number.isFinite(minutes) && minutes > 0 ? minutes : 60;
		}
	}
});
