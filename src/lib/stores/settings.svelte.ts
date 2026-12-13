import { readStorage, writeStorage } from '#lib/utils/storage.ts';

export interface Settings {
	theme: 'auto' | 'light' | 'dark';
	contrast: boolean;
	textSize: 'normal' | 'large' | 'xlarge';
	/** Baru Bahasa Indonesia; tambahkan kode lain di sini saat terjemahan tersedia. */
	language: 'id';
}

const KEY = 'pandu.settings';
const defaults: Settings = { theme: 'auto', contrast: false, textSize: 'normal', language: 'id' };
const isObject = (v: unknown): v is Partial<Settings> => typeof v === 'object' && v !== null;

function load(): Settings {
	const saved = readStorage<Partial<Settings>>(KEY, {}, isObject);
	return {
		theme: saved.theme === 'light' || saved.theme === 'dark' ? saved.theme : defaults.theme,
		contrast: saved.contrast === true,
		textSize:
			saved.textSize === 'large' || saved.textSize === 'xlarge' ? saved.textSize : defaults.textSize,
		language: 'id'
	};
}

export const settings = $state<Settings>(load());

/** Panggil di dalam $effect: menerapkan ke <html> dan menyimpan. */
export function applySettings(): void {
	const root = document.documentElement;
	if (settings.theme === 'auto') delete root.dataset.theme;
	else root.dataset.theme = settings.theme;

	if (settings.contrast) root.dataset.contrast = 'high';
	else delete root.dataset.contrast;

	if (settings.textSize === 'normal') delete root.dataset.textSize;
	else root.dataset.textSize = settings.textSize;

	for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
		const dark =
			settings.theme === 'auto' ? meta.media.includes('dark') : settings.theme === 'dark';
		meta.content = dark ? '#0B1411' : '#FFFFFF';
	}

	writeStorage(KEY, settings);
}
