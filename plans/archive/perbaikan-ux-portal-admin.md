# Perbaikan UI/UX portal admin

Status: **selesai 8 Desember 2026, diarsipkan.** Fase 1 di-merge (felicidad126/mengundang-api#5),
Fase 2 di-merge (felicidad126/mengundang-api#6), Fase 3 di-merge (felicidad126/mengundang-api#7).
Ketiganya dirilis ke produksi 8 Desember 2026. Catatan pelaksanaan ada di akhir.
Sumber: review UI/UX portal admin 8 Desember 2026, 16 temuan (halaman review di claude.ai,
https://claude.ai/artifact/WWWP9tEN44euwHrc6s2XZi). Nomor temuan di bawah mengikuti review itu.
Repo: `felicidad126/mengundang-api`, branch `claude/wizardly-franklin-np42zg`.

## Masalah

Portal admin sudah rapi dan konsisten, tetapi:

- Batas RSVP tampil sebagai tanggal yang tidak pernah diisi admin ("12 Des 2026, 00.00 WIB" untuk
  batas 11 Des). API menerima `zona` saat acara dibuat (`src/admin.ts:45-51`) tetapi tidak
  menyimpannya, lalu portal menampilkan waktu dalam zona perangkat (`portal/src/format.ts:29`).
- Cincin fokus keyboard hanya 2,3:1 (terang) dan 1,9:1 (gelap); WCAG 1.4.11 meminta 3:1.
- Di HP, tabel RSVP terpotong dan pekerjaan harian (cari tamu, hubungi lewat WhatsApp) lambat.

## Hasil yang dituju (kriteria sukses)

1. Acara dengan batas 11 Des di zona WITA tampil "11 Des 2026, 24.00 WITA" di daftar dan detail,
   di perangkat berzona apa pun. Acara lama di produksi ikut benar setelah migrasi.
2. Cincin fokus minimal 3:1 terhadap latarnya di tema terang dan gelap (diukur dari warna yang
   dihitung browser).
3. Kolom email dan kata sandi di halaman masuk sama tinggi (40 px).
4. Di lebar 375 px, setiap RSVP terbaca utuh tanpa geser samping, dan tombol WhatsApp-nya minimal
   44 px tinggi.
5. Semua temuan 1–16 tertutup atau tercatat alasannya di log keputusan.
6. `pnpm lint`, `pnpm build`, `pnpm test` hijau di lokal dan CI di setiap fase.

## Fase dan langkah

Satu fase = satu PR, berurutan. Fase 1 dulu karena memuat migrasi dan dua temuan "harus".

### Fase 1 — Harus diperbaiki: batas RSVP, cincin fokus, kolom sandi (temuan 1, 2, 9)

Terverifikasi bila: kriteria sukses 1–3 terbukti lewat skrip pemeriksa (lihat Verifikasi), dan
uji migrasi naik/turun/naik lolos.
Berkas: `src/db/migrasi.ts`, `src/admin.ts`, `src/rute/admin.ts`, `test/db.test.ts`,
`test/portal-admin.test.ts`, `portal/src/{tipe,format}.ts`, `portal/src/gaya.css`,
`portal/src/halaman/{DaftarAcara,DetailAcara}.vue`, `portal/src/komponen/TabelRsvp.vue`,
`test/portal-format.test.ts` (baru).

#### Langkah 1.1: Simpan zona acara (Ukuran: M)
- Kriteria: migrasi `0003_zona_acara` menambah `acara.zona text NOT NULL`, mengisi acara lama dari
  jam UTC batasnya (17 → Asia/Jakarta, 16 → Asia/Makassar, 15 → Asia/Jayapura, lainnya
  Asia/Jakarta), punya jalur turun; `buatAcara` menyimpan zona; `GET /api/admin/acara` dan
  `/acara/:slug` mengembalikan `zona`.
- Perintah verifikasi: `TEST_DATABASE_URL=… pnpm test -- test/db.test.ts test/portal-admin.test.ts`
- Seam uji: uji migrasi di `test/db.test.ts` (daftar versi + isi ulang dari jam batas), uji
  respons di `test/portal-admin.test.ts` ("membuat acara…").
- Diblokir oleh: tidak ada.

#### Langkah 1.2: Tampilkan batas dalam zona acara (Ukuran: S)
- Kriteria: fungsi murni `formatBatasRsvp(iso, zona)` → "11 Des 2026, 24.00 WITA" (versi panjang
  dengan hari untuk detail); dipakai di daftar (kolom "Batas RSVP"), detail (kepala halaman:
  "RSVP dibuka sampai …" / "RSVP ditutup …"); pilihan zona CSV bawaan = zona acara.
- Perintah verifikasi: `pnpm test -- test/portal-format.test.ts` lalu skrip pemeriksa.
- Seam uji: `test/portal-format.test.ts` (WIB/WITA/WIT, akhir bulan, akhir tahun, zona di luar
  Indonesia jatuh ke singkatan Intl).
- Diblokir oleh: 1.1.

#### Langkah 1.3: Cincin fokus dan kolom sandi (Ukuran: XS)
- Kriteria: dua aturan di `gaya.css` (sudah dicoba di review: 5,9:1 dan 4,6:1; kolom sandi 40 px).
- Perintah verifikasi: skrip pemeriksa (kontras cincin di tombol filter, tab, select, menu akun;
  tinggi kolom masuk).
- Seam uji: halaman hasil build dengan API tiruan, terang dan gelap.
- Diblokir oleh: tidak ada.

### Fase 2 — Detail acara dan daftar acara (temuan 3, 4, 5, 6, 7, 10, 11, 13, 14)

Terverifikasi bila: kriteria sukses 4 terbukti di 375 px, pencarian dan urutan bekerja di data
contoh 120 RSVP / 6 acara, dan tidak ada geser samping di 375/768/1440 px.
Berkas: `portal/src/halaman/{DaftarAcara,DetailAcara}.vue`, `portal/src/komponen/{TabelRsvp,DaftarUcapan}.vue`,
`portal/src/format.ts`, `portal/src/gaya.css`, komponen baru `portal/src/komponen/Pemberitahuan.vue`
+ `portal/src/pemberitahuan.ts`, `portal/src/App.vue`, `test/portal-format.test.ts`.

#### Langkah 2.1: Satuan, kosakata, dan ukuran teks (Ukuran: S)
- Kriteria: satu kosakata "Hadir / Masih ragu / Tidak hadir" di filter, pil, kolom, dan kartu;
  angka jawaban diberi satuan ("2 jawaban"), kartu gabungan "Tidak hadir · ragu" dipecah; pesan
  tamu 14 px warna teks utama, galat dan bantuan form 14 px, angka filter minimal 12 px.
- Perintah verifikasi: skrip pemeriksa (ukuran huruf terhitung) + lihat tangkapan layar.
- Seam uji: halaman hasil build.
- Diblokir oleh: Fase 1.

#### Langkah 2.2: Tabel RSVP: cari, tampilan HP, ikon hapus (Ukuran: M)
- Kriteria: kotak cari nama/nomor (disaring di browser, digabung dengan filter kehadiran, ada
  keadaan "tidak ada yang cocok"); di bawah 768 px daftar bertumpuk (nama + pil + jumlah, tombol
  WhatsApp selebar baris, pesan, tombol hapus); ikon hapus abu-abu saat diam, merah saat
  disorot/fokus; filter dan Unduh CSV disembunyikan bila RSVP 0.
- Perintah verifikasi: skrip pemeriksa di 375 px (tanpa geser samping, target WhatsApp ≥ 44 px).
- Seam uji: fungsi saring murni di `format.ts` diuji di `test/portal-format.test.ts`; tampilan di
  halaman hasil build.
- Diblokir oleh: 2.1.

#### Langkah 2.3: Urutan dan kepala daftar acara (Ukuran: S)
- Kriteria: urutan Hari ini → Akan datang (terdekat dulu) → Sudah lewat (terbaru dulu) dengan
  baris pemisah kelompok; judul kecil "Portal admin" diganti jumlah acara; tombol "Buat acara" di
  kepala halaman disembunyikan saat kosong.
- Perintah verifikasi: `pnpm test -- test/portal-format.test.ts` (fungsi urut murni) + skrip.
- Seam uji: `test/portal-format.test.ts`.
- Diblokir oleh: Fase 1.

#### Langkah 2.4: Kartu tag dan info batas (Ukuran: S)
- Kriteria: kartu "Pasang di undangan" penuh hanya setelah acara dibuat (`?baru=1`) atau selama
  RSVP dan ucapan 0; selain itu satu baris "Tag undangan · Salin tag"; batas kosong tertulis
  "Tanpa batas RSVP".
- Perintah verifikasi: skrip (posisi tab RSVP di 375 px masuk layar pertama untuk acara berisi).
- Seam uji: halaman hasil build.
- Diblokir oleh: 1.2.

#### Langkah 2.5: Pemberitahuan setelah menghapus (Ukuran: S)
- Kriteria: toast di wilayah `aria-live` setelah RSVP atau acara dihapus ("RSVP dari Budi Santoso
  dihapus."); fokus pindah ke tombol hapus baris berikutnya, atau ke judul tabel bila habis.
- Perintah verifikasi: skrip keyboard (fokus setelah hapus bukan `<body>`, teks toast terbaca).
- Seam uji: halaman hasil build.
- Diblokir oleh: 2.2.

### Fase 3 — Form, keyboard, dan bahasa (temuan 8, 12, 15, 16)

Terverifikasi bila: slug ganda ditandai di kolomnya dengan saran, dan pemeriksaan keyboard lulus.
Berkas: `src/admin.ts`, `src/galat.ts`, `src/rute/admin.ts`, `test/portal-admin.test.ts`,
`portal/src/layanan/api.ts`, `portal/src/halaman/{AcaraBaru,DetailAcara,MasukHalaman}.vue`,
`portal/src/komponen/{TataLetak,KonfirmasiModal,KotakModal}.vue`, `portal/src/gaya.css`,
`portal/src/format.ts`.

#### Langkah 3.1: Galat slug di kolomnya (Ukuran: S)
- Kriteria: respons 400 slug ganda membawa `kolom: "slug"` (bentuk yang sama dengan galat validasi
  di `src/app.ts:60`); portal menampilkan galat berkolom di bawah kolomnya, dengan tombol
  "Pakai laras-bima-2".
- Perintah verifikasi: `pnpm test -- test/portal-admin.test.ts` + skrip.
- Seam uji: uji "membuat acara…" (respons ganda), fungsi saran slug di `test/portal-format.test.ts`.
- Diblokir oleh: Fase 2.

#### Langkah 3.2: Pola keyboard (Ukuran: S)
- Kriteria: ←/→ berpindah tab RSVP/Ucapan dan pilihan tersimpan di alamat (`#ucapan`); menu akun
  jadi tombol + daftar biasa (tanpa `role="menu"`); modal hapus acara memfokus kolom ketik.
- Perintah verifikasi: skrip keyboard.
- Seam uji: halaman hasil build.
- Diblokir oleh: Fase 2.

#### Langkah 3.3: Bahasa dan target sentuh (Ukuran: S)
- Kriteria: label slug dan petunjuk lupa sandi sesuai keputusan K4; di bawah 576 px tombol kecil
  minimal 40 px dan tautan "Semua acara" punya area sentuh 44 px.
- Perintah verifikasi: skrip (ukuran target di 375 px).
- Seam uji: halaman hasil build.
- Diblokir oleh: Fase 2.

## Verifikasi

- Lokal (sudah dicoba 8 Desember 2026): Node 22 + PostgreSQL 16 di container,
  `pnpm install --frozen-lockfile --config.engine-strict=false`, `pnpm lint`, `pnpm build`,
  `TEST_DATABASE_URL=postgres://mengundang:mengundang@localhost:5432/mengundang_uji pnpm test`
  (81 uji lolos sebelum perubahan). CI (Node 26 + PostgreSQL 18) tetap penentu.
- Skrip pemeriksa tampilan (Playwright, di luar repo): menyajikan `dist/portal` dengan API tiruan
  berisi data contoh, memotret 375/768/1440 px terang dan gelap, mengukur kontras cincin fokus,
  ukuran huruf, tinggi target, dan geser samping. Hasilnya dirangkum di badan PR.

## Keputusan

| # | Keputusan | Pilihan | Alasan |
| --- | --- | --- | --- |
| K1 | Cakupan | Semua 16 temuan, 3 fase berurutan | Dua temuan "harus" dan migrasinya dirilis lebih dulu; sisanya menyusul tanpa menahan Fase 1 |
| K2 | Zona acara disimpan di database | Kolom `acara.zona`, migrasi `0003_zona_acara` dengan jalur turun; acara lama diisi dari jam UTC batasnya | Menebak zona dari jam rapuh bila batas kelak bisa diatur per jam; zona tersimpan juga jadi bawaan zona CSV |
| K3 | Format batas RSVP | "11 Des 2026, 24.00 WITA" (detail: dengan hari) | Sama dengan bantuan form ("pukul 24.00") dan dengan yang diisi admin |
| K4 | Label slug dan petunjuk lupa sandi | "Kode acara" (galat ikut: "Isi kode acara."); "Lupa kata sandi? Hubungi pemilik server untuk mengaturnya ulang." | "Alamat" menyiratkan URL; staf tidak perlu nama perintah CLI |
| K5 | Cara pengiriman | Satu PR per fase dari `claude/wizardly-franklin-np42zg`; fase berikutnya dimulai dari `main` terbaru setelah PR sebelumnya di-merge | PR kecil lebih mudah ditinjau, Fase 1 bisa dirilis sendiri |
| K6 | Urutan acara diatur di portal, bukan di API | Portal | CLI `acara:daftar` dan uji API tidak berubah |
| K7 | Menu akun memakai pola tombol + daftar, bukan menu ARIA penuh | Tombol + daftar | Dua item saja; lebih sederhana daripada menambah navigasi panah |
| K8 | Tanpa dependensi baru | Tidak ada | Playwright dipakai dari luar repo hanya untuk memeriksa |
| K9 | RSVP di HP tidak dibagi per halaman | Satu daftar + kotak cari | Diukur di 375 px: 120 RSVP tampil 0,15 dtk, 500 RSVP 0,25 dtk; cari 20–50 ms. Halaman memang panjang (120 RSVP = 32 layar), tetapi mencari tamu tertentu kini lewat kotak cari, bukan menggulir |
| K10 | Saringan kehadiran di bawah 768 px berupa select | Select "Hadir (5)" | Empat tombol dengan label lengkap ("Masih ragu", "Tidak hadir") tidak muat di 343 px |
| K11 | Pil status per baris di daftar acara dihapus | Judul kelompok saja | Judul kelompok (Hari ini, Akan datang, Sudah lewat) sudah menyatakannya; pil di setiap baris jadi berulang |

## Belum ditentukan

Tidak ada lagi. Butir terakhir (fokus awal modal di Fase 3) terjawab: prop `focus-trap` milik
`vue-final-modal` 5 meneruskan opsi `initialFocus` ke focus-trap, jadi `KotakModal.vue` tidak perlu
diubah.

## Selalu / Tidak pernah

- Selalu: tetap memakai komponen dan token Tabler; setiap perubahan teks berbahasa Indonesia
  mengikuti gaya yang ada; setiap fase hijau sendiri; migrasi punya jalur turun.
- Tidak pernah: mengubah API publik untuk tamu, `/acara.js`, atau repo situs; mengubah keluaran
  perintah CLI; menambah fitur baru (ubah acara, portal customer); ganti gaya/merek portal;
  merilis ke server (itu langkah pemilik, `docs/operasi.md` "Rilis versi baru").

## Tindakan pemilik

- Setelah PR Fase 1 di-merge dan image terbit: rilis seperti biasa (backup → `migrate` → `api`),
  karena Fase 1 memasang migrasi `0003_zona_acara`. Batal rilis: `migrate down --konfirmasi
  0003_zona_acara` dengan image baru, lalu kembalikan digest.
- Fase 2 dan 3 tanpa migrasi: cukup rilis ulang `api`. Bila ketiganya dirilis sekaligus, jalankan
  `migrate` lebih dulu seperti di atas.
- **Selesai 8 Desember 2026:** ketiga fase dirilis sekaligus dari `9323aa1`, image
  `ghcr.io/felicidad126/mengundang-api@sha256:eb2eff7440d4b4263d4c660026d11f98bc6344596971ac39b4e8d39289684a8d`.
  Backup sebelum migrasi: `mengundang-produksi-20261208T094636Z.tar.gpg`; digest image sebelumnya
  dicatat di server (`/root/mengundang-image-sebelumnya.txt`) untuk batal rilis. Hasil:
  `Migrasi dipasang: 0003_zona_acara`; satu acara lama (`keren-malu`, batas 17:00 UTC) terisi
  `Asia/Jakarta`, sesuai; `/api/health` ok. Diperiksa dari luar: portal yang tersaji sama dengan
  hasil build `main` (`index-DLCXrokR.js`) dan memuat teks baru ketiga fase; API tamu dan `/acara.js`
  tetap menjawab 200.

## Progres

| Fase | Status |
| --- | --- |
| Fase 1 — batas RSVP, cincin fokus, kolom sandi | di-merge (felicidad126/mengundang-api#5); dirilis 8 Desember 2026 (migrasi 0003 terpasang) |
| Fase 2 — detail dan daftar acara | di-merge (felicidad126/mengundang-api#6); dirilis 8 Desember 2026 |
| Fase 3 — form, keyboard, bahasa | di-merge (felicidad126/mengundang-api#7); dirilis 8 Desember 2026 |

Catatan Fase 1:
- Baris batas RSVP pindah dari kartu "Pasang di undangan" ke kepala halaman detail. Acara tanpa
  batas belum menampilkan apa pun di sana; tulisan "Tanpa batas RSVP" tetap di langkah 2.4.
- `portal/src/format.ts` mengimpor `./tipe.js` (berakhiran .js) karena kini juga diimpor uji Node.
- `deploy/uji-asap.sh`: 0003 diturunkan lalu dinaikkan lagi, dan zona acara uji diperiksa lewat psql.
- Bukti: `pnpm lint`, `pnpm build`, `pnpm test` (91 uji) lulus; skrip pemeriksa: batas WITA tampil
  "11 Des 2026, 24.00 WITA" dari perangkat WIB maupun WIT, cincin fokus 5,93:1 (terang) dan 4,64:1
  (gelap), kolom email dan sandi 40 px, tanpa geser samping di 375/768/1440 px.

Catatan Fase 2:
- Komponen toast bernama `TumpukanPemberitahuan.vue` (bukan `Pemberitahuan.vue`): aturan lint Vue
  meminta nama komponen dua kata.
- Kotak cari RSVP memakai `.form-control`, yang belum ikut aturan cincin fokus Fase 1 (2,25:1).
  Aturannya kini mencakup `.form-control`, dan kolom bergalat yang difokus memakai cincin merah
  penuh (4,82:1 terang, 3,14:1 gelap, sebelumnya sekitar 2,1:1).
- Bukti: `pnpm lint`, `pnpm build`, `pnpm test` (105 uji) lulus; skrip pemeriksa Fase 1 dan Fase 2
  lulus di 375/768/1440 px, tema terang dan gelap.

Catatan Fase 3:
- `KotakModal.vue` tidak diubah: fokus awal modal hapus acara cukup diatur lewat prop `focus-trap`
  dari `KonfirmasiModal.vue`.
- Saran kode acara memakai daftar acara (`GET /api/admin/acara`) untuk melewati kode yang sudah
  terpakai. Permintaan itu hanya dikirim setelah server menolak kode ganda. Bila gagal, saran tetap
  diberikan dan server yang menolaknya bila ternyata terpakai juga.
- Batas tinggi 40 px untuk `.btn-sm`, `.form-select-sm`, `.form-control-sm` berlaku di seluruh
  portal di bawah 576 px, bukan per tombol.
- README kini mencatat bahwa galat bisa membawa `kolom`: galat validasi skema sudah membawanya
  sebelum fase ini, tetapi belum tertulis.
- Bukti: `pnpm lint`, `pnpm build`, `pnpm test` (111 uji) lulus; skrip pemeriksa Fase 3 lulus
  (kode ganda, tab, menu akun, modal, target sentuh 375 px, terang dan gelap); skrip Fase 1, Fase 2,
  dan kontras cincin fokus dijalankan ulang dan tetap lulus.

## Catatan pelaksanaan

Yang terkirim: ke-16 temuan review tertutup dalam tiga PR (felicidad126/mengundang-api#5, #6, #7).

| Temuan | Fase | Hasil |
| --- | --- | --- |
| 1 Batas RSVP salah zona | 1 | Kolom `acara.zona` (migrasi 0003); "11 Des 2026, 24.00 WITA" di perangkat berzona apa pun |
| 2 Cincin fokus lemah | 1, 2 | 5,93:1 terang, 4,64:1 gelap; kolom bergalat 4,82:1 dan 3,14:1 |
| 3 Tabel RSVP terpotong di HP | 2 | Daftar bertumpuk di bawah 768 px |
| 4 Tanpa pencarian, urutan acara | 2 | Kotak cari RSVP; acara dikelompokkan Hari ini, Akan datang, Sudah lewat |
| 5 Satuan angka | 2 | "14 orang", "2 jawaban" |
| 6 Kartu "Pasang di undangan" | 2 | Satu baris "Tag undangan · Salin tag" bila acara sudah berisi |
| 7 Teks kecil | 2 | Pesan tamu, galat, dan bantuan 14 px; angka di saringan 12 px |
| 10 Hapus tanpa umpan balik | 2 | Toast dan fokus ke baris berikutnya |
| 11 Ikon hapus merah | 2 | Abu-abu saat diam, merah saat disorot atau difokus |
| 13 Penanda berulang | 2 | Pil status per baris dihapus (K11) |
| 14 Alat tak berguna saat RSVP 0 | 2 | Cari, saring, dan Unduh CSV disembunyikan |
| 8 Galat slug ganda | 3 | Ditandai di kolomnya dengan saran kode |
| 9 Kolom sandi | 1 | Kolom email dan sandi sama tinggi (40 px) |
| 12 Pola keyboard | 3 | Tab berpanah + `#ucapan`, menu tombol + daftar, fokus awal modal |
| 15 Istilah | 3 | "Kode acara", petunjuk lupa sandi tanpa perintah CLI |
| 16 Target sentuh | 2, 3 | WhatsApp dan hapus 44 px, kontrol kecil 40 px, "Semua acara" 44 px |

Penyimpangan dari rencana:
- Keputusan K9–K11 lahir saat Fase 2 dari pengukuran, bukan dari pertanyaan ke pemilik (lihat tabel
  keputusan).
- Fase 1: baris batas RSVP pindah ke kepala halaman detail; Fase 2: nama komponen toast
  `TumpukanPemberitahuan.vue`; Fase 3: `KotakModal.vue` tidak disentuh. Rinciannya di catatan
  per fase di atas.
- Tidak ada pertanyaan ke pemilik di tengah pelaksanaan.

Bukti verifikasi: setiap fase lulus `pnpm lint`, `pnpm build`, `pnpm test` (91, 105, lalu 111 uji)
dan CI ("Lint, build, uji" serta "Image + uji asap compose produksi"); skrip Playwright pada hasil
build di 375/768/1440 px, tema terang dan gelap, dijalankan ulang di setiap fase.
