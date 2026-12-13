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
	PUBLIC_AREA_BBOX: {
		public: true,
		static: true,
		description: 'Kotak batas area Semeru: barat,selatan,timur,utara',
		schema: (value) => value?.trim() || '112.75,-8.40,113.25,-7.95'
	},
	PUBLIC_DUP_RADIUS_M: {
		public: true,
		static: true,
		description: 'Radius (meter) untuk peringatan titik sejenis yang mungkin ganda.',
		schema: (value) => (Number(value) > 0 ? Number(value) : 100)
	},
	PUBLIC_CONFLICT_MINUTES: {
		public: true,
		static: true,
		description: 'Selang (menit): status lokasi berbeda dari petugas lain ditandai konflik.',
		schema: (value) => (Number(value) > 0 ? Number(value) : 10)
	},
	PUBLIC_SMS_REPORT_NUMBER: {
		public: true,
		static: true,
		description: 'Nomor tujuan laporan hambatan lewat SMS. Kosong = tombol SMS dinonaktifkan.',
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
