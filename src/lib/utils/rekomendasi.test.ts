import { describe, expect, it } from 'vitest';
import { splitSteps } from './rekomendasi.ts';

describe('splitSteps', () => {
	it('memecah menurut nomor di awal baris dan membuang judul', () => {
		const text = 'Rekomendasi\n1. Jauhi sungai sejauh 13 km.\n2. Radius 5 Km.\n3. Waspada lahar.';
		expect(splitSteps(text)).toEqual({
			lead: '',
			steps: ['Jauhi sungai sejauh 13 km.', 'Radius 5 Km.', 'Waspada lahar.']
		});
	});

	it('menyimpan kalimat pembuka, dan teks tanpa nomor tetap utuh', () => {
		expect(splitSteps('SIMULASI.\n1. Pergi.').lead).toBe('SIMULASI.');
		expect(splitSteps(' Ikuti arahan petugas. ').steps).toEqual(['Ikuti arahan petugas.']);
	});
});
