# PANDU

**Pemetaan Arah & Navigasi Darurat Utama.** PWA mobile-first untuk tanggap darurat erupsi
Gunung Semeru. Repositori ini hanya **frontend**.

> Aplikasi ini bukan kanal peringatan resmi. Seluruh data bawaan adalah **data contoh**.

## Status pengerjaan

| Tahap | Isi | Status |
| --- | --- | --- |
| 1 | Scaffold, design tokens, lapisan data mock, komponen dasar | Selesai |
| 2 | Intro dan layar warga (termasuk MapView dan kompas) | Selesai |
| 3 | Area petugas | Selesai |
| 4 | PWA, offline, perapian | Selesai |

### Pembaruan multi-peran (berjalan)

| Tahap | Isi | Status |
| --- | --- | --- |
| 1 | Types, API, mock, util (poligon, parser SMS, total evakuasi) | Selesai |
| 2 | Tambah titik di peta dan alur verifikasi | Selesai |
| 3 | Lapor hambatan warga (antrean lokal dan SMS) | Selesai |
| 4 | Dashboard operator | Selesai |
| 5 | Sinkronisasi, presence, perapian | Belum |

Data desa, pos, dan fasilitas lama tetap dipakai layar evakuasi sampai layarnya dipindahkan.

### Titik di peta dan verifikasi (Tahap 2)

- **Masuk:** satu halaman `/masuk` untuk petugas dan operator (`/petugas/login` dialihkan ke sana),
  lalu diarahkan sesuai peran.
- **Tambah titik** (petugas di `/petugas/peta`, operator di `/operator/peta`): tekan lama di peta
  (mouse: klik kanan) atau tombol "Tambah titik di tengah peta". Koordinat dibatasi
  `PUBLIC_AREA_BBOX`; ada peringatan duplikat (`PUBLIC_DUP_RADIUS_M`) dan konfirmasi bila posko
  berada di KRB II/III. Zona yang dipakai masih **ilustrasi**.
- **Titik petugas** berstatus `menunggu`. Tambah, usul, dan ubah dari petugas masuk antrean
  IndexedDB (`pandu`/`antrean`) sehingga bisa dibuat offline; chip "Belum tersinkron" tampil sampai
  terkirim. Penambahan oleh operator butuh jaringan.
- **Verifikasi** (`/operator/verifikasi`): antrean tertua dulu, cari, 20 per halaman. Setujui,
  Tolak (alasan wajib), atau Gabung; konflik versi meminta muat ulang. Hambatan dari warga/SMS
  diberi masa berlaku dalam jam.
- **Warga** (`/peta`) hanya melihat posko, desa, dan hambatan `aktif`, dengan label "Data lapangan,
  diverifikasi [waktu], bukan data resmi".
- **Belum ada:** navigasi petugas 4 tab (Tahap 5).

### Laporan hambatan warga (Tahap 3)

- **Layar:** `/lapor` (dari Bantuan dan Peta) dan `/lapor/saya`. Tanpa login, nama, nomor, atau berkas.
  Lokasi dari GPS atau desa pilihan; penanda bisa digeser, atau tekan lama di peta.
- **Antrean lokal:** IndexedDB (`pandu`/`laporan`). Status Menunggu sinyal, Terkirim, Diterima,
  Ditolak. Dikirim saat aplikasi dibuka, saat tersambung, saat tab kembali terlihat, dan tiap 30 detik.
  Tidak memakai Background Sync, jadi laporan tidak terkirim selama aplikasi tertutup.
- **SMS:** `PANDU HAMBATAN | JENIS | lat,lng | dd/mm hh:mm | catatan` ke `PUBLIC_SMS_REPORT_NUMBER`
  (kosong = tombol nonaktif). Jam dalam WIB. Aplikasi tidak bisa tahu apakah SMS jadi dikirim, sehingga
  laporan tetap diantrekan dan operator dapat menerimanya dua kali (gabungkan saat verifikasi).
- **Anti-spam (sisi klien, mudah diakali):** validasi jenis, wilayah, dan panjang catatan; maksimal 5
  laporan per jam per perangkat. `verifyHuman()` (`lib/utils/verify-human.ts`) masih kosong dan
  dipanggil saat pengiriman.

### Dashboard operator (Tahap 4)

Desktop lebih dulu; di layar kecil sidebar menjadi tombol Menu. Strip atas menampilkan status MAGMA,
petugas online, dan petugas yang tertinggal lebih dari 10 menit.

| Halaman (`/operator/…`) | Isi |
| --- | --- |
| `tindakan` | Menunggu verifikasi (laporan berdekatan sejenis jadi satu entri), butuh bantuan, konflik data, lokasi tanpa pembaruan, posko ≥ 90%, penugasan/instruksi belum diterima |
| `peta` | Semua titik, filter jenis, status, dan sumber |
| `verifikasi` | Laci detail, gabung laporan, dan formulir tempel SMS dengan pratinjau serta galat per bagian |
| `evakuasi` | Progres per zona (KRB III, II, I) dan lokasi, kontribusi per petugas, koreksi (delta negatif). Persentase hanya bila perkiraan jumlah warga terisi |
| `petugas` | Setujui, nonaktifkan, wilayah, terakhir sinkron |
| `lokasi` | Tambah, ubah (`ifVersion`), arsipkan; impor/ekspor CSV (maks. 200 KB, 500 baris, galat per baris). Impor selalu menambah titik baru, tidak memperbarui |
| `penugasan`, `instruksi` | Kirim ke petugas; templat WhatsApp hanya untuk disalin, tidak ada kirim massal ke warga |
| `log`, `pengaturan` | Log hanya baca; ambang data kedaluwarsa, masa berlaku laporan, wilayah |

Perubahan dari perangkat lain muncul pada penyegaran berkala; sinkronisasi penuh dibuat di Tahap 5.

## Menjalankan

Butuh Node.js 22.17 atau lebih baru.

```bash
npm install
cp .env.example .env  
npm run dev           
npm run check          
npm run build          
npm run preview       
```

### Pilihan adapter

`adapter-static` dalam mode SPA (`200.html` sebagai fallback). Semua data diambil dari browser,
tidak ada logika server di frontend, dan hasil statis mudah disimpan untuk offline. Server web
harus mengarahkan rute yang tidak ditemukan ke `200.html`.

### Catatan SvelteKit 3

- Konfigurasi ada di `vite.config.ts`; `svelte.config.js` tidak lagi didukung.
- Alias `$lib` diganti `#lib/…` dengan ekstensi berkas (contoh `#lib/api/client.ts`).
- Variabel env dideklarasikan di `src/env.ts` dan diimpor dari `$app/env/public`.

## Struktur folder

```
src/
  app.css            design tokens dan gaya dasar
  app.html
  env.ts             daftar variabel PUBLIC_ beserta nilai bawaan
  service-worker/    cache app shell (punya tsconfig sendiri)
  lib/
    api/             types, client (pintu data), http (backend), mock, config
    components/      komponen UI
    data/            data lokal: desa, kontak, panduan, SOP, label fasilitas, zona ilustrasi
    stores/          lokasi, data warga, sesi dan data petugas, pengaturan, peta offline, jaringan, jam
    utils/           jarak dan arah, waktu/kedaluwarsa, salin teks, localStorage aman, poligon,
                     parser SMS, CSV, hitungan dashboard
  routes/
    intro/           pengenalan 3 slide
    (warga)/         beranda, peta, bantuan, pengaturan, lapor (tanpa login)
    masuk/           masuk petugas dan operator
    petugas/(app)/   peta, evakuasi, lokasi, sop, pesan (dijaga guard sesi)
    operator/(app)/  tindakan, peta, verifikasi, evakuasi, petugas, lokasi, penugasan,
                     instruksi, log, pengaturan (dijaga guard peran operator)
static/              manifest.webmanifest dan ikon placeholder
```

## Peta, lokasi, dan kompas

- **Peta:** MapLibre GL JS dibungkus `MapView.svelte`. `PUBLIC_TILE_URL` berisi URL style MapLibre.
  Bila kosong, offline, atau gagal dimuat, peta memakai latar polos; zona dan pos tetap tampil.
- **Zona bahaya** di `src/lib/data/peta-contoh.ts` adalah **ilustrasi**, bukan peta KRB resmi. Ganti
  dengan GeoJSON resmi Badan Geologi sebelum dipakai sungguhan.
- **Arah ke pos** adalah garis lurus, bukan rute jalan.
- **Peta offline** masih simulasi (TODO PMTiles). Dianggap kedaluwarsa setelah 30 hari.
- **Lokasi:** GPS dicoba dulu, lalu pilihan desa manual. Lebih dari 40 km dari desa terdekat dianggap
  di luar wilayah cakupan. Posisi GPS tidak disimpan, kecuali koordinat pada laporan hambatan yang
  dikirim warga sendiri.
- **Lokasi dan kompas** hanya berjalan di `https://` atau `localhost`.
- **Nomor BPBD** di `src/lib/data/kontak.ts` sengaja kosong; isi dengan nomor resmi.

## Area petugas

- Masuk lewat ikon gembok di kanan atas (`/masuk`). Layar lebar (≥ 1024 px) memakai sidebar, ponsel memakai
  navigasi bawah.
- **Guard rute hanya mengatur tampilan.** Backend WAJIB memeriksa sesi dan hak akses di setiap
  permintaan, mengisi nama petugas sendiri, dan memvalidasi ulang semua angka.
- **Sesi** di perangkat hanya berisi nama dan waktu habis, tanpa token atau kata sandi.
- **Catatan evakuasi** bersifat append-only (`delta` positif atau negatif). Tanpa jaringan, catatan
  masuk antrean di perangkat dan dikirim saat tersambung. Pengiriman ulang aman karena backend
  diharapkan mengabaikan `id` yang sama.
- **Sinkron antarpetugas** dengan menarik data setiap 30 detik. Pada mock, "server" hanyalah
  localStorage peramban yang sama, jadi tidak tersinkron antarperangkat.
- **Pos pengungsian** (tab di menu Evakuasi): tambah pos dengan nama dan **kapasitas maksimal**, yang
  bisa diubah kapan saja. Petugas juga mengisi jumlah pengungsi saat ini; aplikasi menampilkan sisa
  tempat, "Penuh", atau kelebihan kapasitas. Bisa offline.
- Kapasitas pos contoh ikut tampil di kartu pos terdekat warga. Pos yang ditambahkan petugas belum punya
  koordinat, jadi tidak muncul di peta atau rekomendasi warga.
- **Desa** ditambahkan petugas sendiri: nama, level KRB, lalu perkiraan jumlah warga. Bisa offline.
  Bila perkiraan kurang, isi kolom **Tambahan warga**; tercatat di log yang sama.
- **Memperbaiki perkiraan awal** butuh jaringan bila desa sudah tersinkron.
- Desa yang ditambahkan manual belum punya koordinat, jadi tidak muncul sebagai titik di peta.
  Belum ada tombol hapus atau ubah nama desa.
- **SOP** tersimpan per perangkat dan perlu divalidasi dengan BPBD.
- **Offline:** area petugas bisa dibuka lagi selama sesi masih berlaku; masuk baru butuh jaringan.

## PWA dan offline

- **Pasang aplikasi:** `manifest.webmanifest` (`display: standalone`). Butuh `https://` atau
  `localhost`. Ikon di `static/icons/` masih placeholder.
- **Service worker** (`src/service-worker/index.ts`) menyimpan app shell: hasil build, isi `static/`,
  dan semua halaman. Halaman memakai jaringan dulu, berkas app shell memakai cache dulu.
- **Data tidak di-cache oleh service worker** (API, tile peta, situs lain). Data terakhir disimpan
  aplikasi di perangkat beserta waktunya.
- **Versi baru** aktif setelah semua tab aplikasi ditutup.
- **Server web** harus menyajikan `200.html` untuk rute yang tidak ditemukan, dan jangan memberi
  cache panjang pada `service-worker.js`.
- **Belum dikerjakan (TODO di kode):** Web Push dan cache tile peta / PMTiles.

Saat pengembangan, bila tampilan lama terus muncul di `localhost`, hapus lewat DevTools →
Application → Service Workers → Unregister.

## Batasan yang perlu diuji sebelum dipakai

Belum diuji di perangkat asli: GPS, kompas, URL tile sungguhan, tautan telepon/SMS/WhatsApp,
pemasangan PWA, pembaca layar dan navigasi keyboard, serta pengukuran kontras.

Build menampilkan peringatan ukuran chunk (> 500 kB) dari MapLibre GL; pustaka ini hanya dimuat
saat peta ditampilkan, tetapi ikut disimpan untuk offline.

## Beralih dari mock ke backend

1. Isi `.env`: `PUBLIC_USE_MOCK=false` dan `PUBLIC_API_BASE=https://alamat-backend/api`.
2. Build ulang (nilai env ditanam saat build).
3. Sesuaikan path di `src/lib/api/http.ts` dengan kontrak backend.

Halaman dan komponen hanya mengimpor `src/lib/api/client.ts`. Frontend tidak pernah memanggil
API MAGMA langsung.

| Fungsi | Permintaan yang diharapkan |
| --- | --- |
| `getVolcanoStatus` | `GET /status` |
| `getImpactEstimate(areaId)` | `GET /impact-estimate?area=…` |
| `getNearestShelters` | `GET /shelters` (jarak dihitung di perangkat) |
| `login` / `logout` | `POST /auth/login`, `POST /auth/logout` (cookie HttpOnly) |
| `listEvacuationLocations` / `setEstimatedTotal` | `GET /evacuation/locations`, `PATCH /evacuation/locations/:id`; `addEvacuationLocation` = `POST /evacuation/locations` berisi `{id, name, krb, estimatedTotal}`, idempoten menurut `id` |
| `listEvacuationEntries` / `addEvacuationEntry` | `GET /evacuation/entries`; `POST` berisi `{id, locationId, delta, createdAt, kind?}`, idempoten menurut `id` |
| `listFacilities` / `updateFacilityStatus` | `GET /facilities`; `PATCH /facilities/:id` berisi `{status, changedAt}` |
| `listPosts` / `savePost` | `GET /posts`, `PUT /posts/:id` berisi isian yang berubah (`name`, `capacity`, `occupancy`) dan `changedAt`; membuat pos bila `id` belum ada |
| `listMessageTemplates` | `GET /message-templates` |

**Privasi:** koordinat pengguna tidak dikirim ke backend; hanya ID desa terdekat untuk estimasi.

### Data lapangan (Tahap 1)

**Otorisasi sebenarnya WAJIB ditegakkan di backend.** Peran di frontend hanya untuk tampilan.

| Peran | Melihat | Boleh |
| --- | --- | --- |
| Warga (tanpa login) | posko, desa, hambatan berstatus `aktif`; tidak pernah area kritis | melaporkan hambatan |
| Petugas | semua titik aktif, hambatan menunggu, titik miliknya yang menunggu | menambah titik (`menunggu`), mengusulkan ubah/hapus, kapasitas dan keterisian posko, evakuasi, status lokasi |
| Operator | semua | menambah titik (`aktif`), mengubah, memverifikasi, mengarsipkan, penugasan, instruksi |

Verifikasi: laporan warga, titik petugas, usulan perubahan, dan salinan SMS masuk ke satu antrean
(`status: menunggu`). Operator menyetujui, menolak (alasan wajib), atau menggabungkan.

Sinkronisasi: server satu-satunya sumber kebenaran dan urutan memakai waktu server. Jumlah
dievakuasi = jumlah `delta` semua event (`src/lib/utils/evakuasi.ts`). Ubah titik memakai
`ifVersion`. Status lokasi: yang terakhir menang; status berbeda dari petugas lain dalam
`PUBLIC_CONFLICT_MINUTES` ditandai `conflict`. Kiriman ulang dengan ID sama tidak menggandakan data.

Data yang sering berubah menerima `since` dan `If-None-Match`; balasan berisi
`{items, removedIds, serverTime}` dengan header `ETag`, atau `304`. Galat: 401 sesi habis, 403, 404,
409 konflik versi, 422, 429.

| Fungsi | Permintaan yang diharapkan |
| --- | --- |
| `listPoints` | `GET /points?view=&since=` |
| `createPoint` / `proposePointChange` | `POST /points`, `POST /points/proposals` |
| `updatePoint` / `verifyPoint` / `archivePoint` | `PATCH /points/:id`, `POST /points/:id/verify`, `POST /points/:id/archive` |
| `submitCitizenReport` / `listMyReports` | `POST /reports`, `POST /reports/status` (tanpa login) |
| `addEvacuationEvent` / `listEvacuationEvents` | `POST`, `GET /evacuation/events` |
| `setLocationStatus` / `listLocationStatuses` | `PUT /locations/:id/status`, `GET /locations/status` |
| `sendHeartbeat` / `listPresence` | `POST /presence/heartbeat`, `GET /presence` |
| `listAssignments` / `createAssignment` / `ackAssignment` | `GET`, `POST /assignments`, `POST /assignments/:id/ack` |
| `listInstructions` / `createInstruction` / `ackInstruction` | `GET`, `POST /instructions`, `POST /instructions/:id/ack` |
| `listAuditLog` | `GET /audit?page=&q=` |
| `listAccounts` / `updateAccount` | `GET /accounts`, `PATCH /accounts/:id` (operator) |
| `getSettings` / `saveSettings` | `GET /settings`, `PUT /settings` (operator) |

TODO backend: otorisasi per peran, validasi ulang semua input, SSE (klien dibuat di Tahap 5),
pembatasan laju, verifikasi manusia, gateway SMS, penyaringan data warga (tanpa identitas petugas).

Mock: nama pengguna berawalan `operator` masuk sebagai operator, selain itu petugas (kata sandi
apa saja minimal 8 karakter). Data tiruan ada di `localStorage` kunci `pandu.mock.db`.

Tes: `npm test`.

## Menguji state dengan mock

Jalankan di konsol browser lalu muat ulang:

```js
localStorage.setItem('pandu.mock', '{"level":3,"estimate":"none","stale":true,"error":false}')
localStorage.setItem('pandu.mock', '{"sessionExpired":true}') // sesi petugas habis
localStorage.removeItem('pandu.mock') // kembali ke bawaan
```

Login tiruan: nama apa saja (3–32 karakter) dengan kata sandi minimal 8 karakter; nama `menunggu`
menghasilkan "akun menunggu persetujuan". Tidak ada kredensial yang disimpan di kode.

## Komponen open source

| Nama | Versi | Sumber | Lisensi | Kegunaan |
| --- | --- | --- | --- | --- |
| Svelte | 5.61.0 | https://github.com/sveltejs/svelte | MIT | Kerangka UI |
| SvelteKit | 3.5.2 | https://github.com/sveltejs/kit | MIT | Rute dan build |
| @sveltejs/adapter-static | 4.0.1 | https://github.com/sveltejs/kit | MIT | Hasil statis |
| @sveltejs/vite-plugin-svelte | 7.3.3 | https://github.com/sveltejs/vite-plugin-svelte | MIT | Integrasi Vite |
| Vite | 8.4.2 | https://github.com/vitejs/vite | MIT | Build tool |
| TypeScript | 6.0.3 | https://github.com/microsoft/TypeScript | Apache-2.0 | Tipe |
| svelte-check | 4.8.0 | https://github.com/sveltejs/language-tools | MIT | Pemeriksaan tipe |
| unplugin-icons | 24.0.1 | https://github.com/unplugin/unplugin-icons | MIT | Ikon saat build |
| @iconify-json/lucide (set ikon Lucide) | 1.2.165 | https://lucide.dev | ISC | Ikon |
| @fontsource/plus-jakarta-sans (font Plus Jakarta Sans) | 5.3.1 | https://fontsource.org/fonts/plus-jakarta-sans | OFL-1.1 | Font |
| MapLibre GL JS | 6.22.0 | https://github.com/maplibre/maplibre-gl-js | BSD-3-Clause | Peta |
| Vitest (hanya pengembangan) | 5.1.2 | https://github.com/vitest-dev/vitest | MIT | Tes |

Dependensi turunan yang terpasang seluruhnya berlisensi MIT, ISC, Apache-2.0, BSD-2-Clause,
BSD-3-Clause, MPL-2.0 (alat build), atau OFL-1.1. Paket `@mapbox/*` yang ikut terpasang adalah
pustaka bantu open source milik MapLibre; layanan Mapbox tidak dipakai.
