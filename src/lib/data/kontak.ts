export interface Kontak {
	label: string;
	/** Kosong = belum diisi; tombol tidak bisa ditekan agar tidak menelepon nomor palsu. */
	number: string;
}

export const kontakDarurat: Kontak[] = [
	{ label: '112 (Darurat)', number: '112' },
	// TODO(data): isi nomor resmi BPBD setempat yang sudah diverifikasi.
	{ label: 'BPBD setempat', number: '' }
];
