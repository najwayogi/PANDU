/** Ditulis ringkas dengan kata sendiri. WAJIB divalidasi BPBD sebelum dipakai sungguhan. */
export const sopGroups = [
	{
		id: 'naik',
		title: 'Saat status naik',
		items: [
			{ id: 'naik-konfirmasi', label: 'Konfirmasi status dan rekomendasi resmi dari MAGMA' },
			{ id: 'naik-koordinasi', label: 'Hubungi koordinator dan BPBD setempat' },
			{ id: 'naik-sosialisasi', label: 'Sosialisasikan ke wilayah yang terancam' },
			{ id: 'naik-pos', label: 'Siapkan pos pengungsian dan jalur evakuasi' },
			{ id: 'naik-rentan', label: 'Data warga yang perlu dibantu (lansia, anak, sakit, difabel)' },
			{ id: 'naik-masker', label: 'Siapkan masker dan pelindung mata' }
		]
	},
	{
		id: 'letusan',
		title: 'Saat letusan',
		items: [
			{ id: 'letusan-evakuasi', label: 'Evakuasi wilayah terancam sesuai rekomendasi resmi' },
			{ id: 'letusan-jauhi', label: 'Arahkan warga menjauhi lereng, lembah, dan aliran lahar' },
			{ id: 'letusan-abu', label: 'Ingatkan warga memakai masker, baju lengan panjang, dan topi' },
			{ id: 'letusan-lensa', label: 'Ingatkan warga tidak memakai lensa kontak' },
			{ id: 'letusan-catat', label: 'Catat jumlah warga yang sudah dievakuasi' }
		]
	},
	{
		id: 'setelah',
		title: 'Setelah letusan',
		items: [
			{ id: 'setelah-abu', label: 'Jaga warga tetap jauh dari area hujan abu' },
			{ id: 'setelah-kendara', label: 'Batasi kendaraan di area hujan abu' },
			{ id: 'setelah-atap', label: 'Bersihkan abu dari atap bila sudah aman' },
			{ id: 'setelah-status', label: 'Tunggu pernyataan resmi sebelum warga kembali' },
			{ id: 'setelah-lapor', label: 'Laporkan kondisi pos dan kebutuhan warga' }
		]
	}
];
