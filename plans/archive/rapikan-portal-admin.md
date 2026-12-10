# Rapikan tata letak portal admin

Status: **selesai 10 Desember 2026.** Di-merge (felicidad126/mengundang-api#9) dan dirilis ke produksi
hari yang sama. Catatan rilis ada di akhir.
Lanjutan dari [`perbaikan-ux-portal-admin.md`](perbaikan-ux-portal-admin.md). Pemilik menilai portal
masih berantakan setelah tiga fase itu dirilis.
Repo: `felicidad126/mengundang-api`, branch `claude/sleepy-thompson-5lntnq`. Hanya `portal/`; API,
`/acara.js`, dan perintah CLI tidak berubah.

## Masalah

Dilihat dari tangkapan layar 375 px dan 1440 px, terang dan gelap, dengan data contoh 6 acara dan 120 RSVP:

1. Detail acara membuka dengan lima kartu angka. Di HP kartunya bertumpuk 2 + 2 + 1, dengan kartu Ucapan
   sendirian selebar layar, dan memakan hampir 300 px sebelum daftar RSVP. Angka yang sama muncul dua
   sampai tiga kali (kartu, tab, tombol saring).
2. Urutan kehadiran berbeda-beda: kartu dan daftar acara memakai Tidak hadir lalu Masih ragu, saringan
   memakai Masih ragu lalu Tidak hadir.
3. Kode acara tampil HURUF BESAR di judul kecil (`ACARA · LARAS-BIMA`), padahal kode selalu huruf kecil.
4. Baris tag di HP terpotong menjadi `<meta …`, jadi tidak berguna.
5. Daftar RSVP di HP: tombol WhatsApp selebar baris dan baris "Diubah … / hapus" terpisah; tombol hapus
   sendirian di satu baris bila tamu tidak mengisi nomor.
6. Daftar ucapan di HP: tombol "Sembunyikan" berbingkai di setiap ucapan, dan teks ucapan terjepit di
   kolom sempit di sebelahnya.
7. Daftar acara: satuan "orang" dan "jawaban" ditulis di setiap sel; kolom Tidak hadir dan Masih ragu
   tidak tampil di HP.

## Perubahan

| # | Perubahan | Berkas |
| --- | --- | --- |
| 1, 2 | Lima kartu diganti satu kartu rekap: tamu hadir (orang), lalu batang dan legenda jawaban Hadir · Masih ragu · Tidak hadir. Jumlah ucapan cukup di tab | `komponen/RekapAcara.vue` (baru), `halaman/DetailAcara.vue` |
| 2 | Satu urutan kehadiran (`URUTAN_KEHADIRAN`) dan satu warna per kehadiran untuk lencana, legenda, dan batang | `format.ts`, `komponen/TabelRsvp.vue` |
| 3, 4 | Kepala halaman: judul, lalu tanggal · batas RSVP · kode (huruf kecil, monospace). Setelah tag terpakai, kartu tag satu baris diganti tombol "Salin tag undangan" di kepala halaman. Di HP keterangannya satu per baris | `halaman/DetailAcara.vue`, `gaya.css` |
| 5 | Daftar RSVP HP: hapus di kanan atas (seperti daftar ucapan), jumlah orang dan waktu diubah dalam satu baris kecil, tombol WhatsApp selebar isinya. Saringan, zona, dan unduh CSV (ikon saja) satu baris | `komponen/TabelRsvp.vue` |
| 6 | Tombol Sembunyikan tanpa bingkai; di HP hanya ikon (nama tombol tetap lewat `aria-label`), teks ucapan selebar baris | `komponen/DaftarUcapan.vue`, `gaya.css` |
| 7 | Daftar acara: kolom Jawaban RSVP, Tamu hadir, Ucapan; satuan di judul kolom, sel cukup angka. Rincian Tidak hadir dan Masih ragu ada di detail acara | `halaman/DaftarAcara.vue` |
| – | Kartu bertab RSVP/Ucapan dipindah ke komponennya sendiri, perilakunya sama; halaman detail dari 293 menjadi 182 baris | `komponen/TabRsvpUcapan.vue` (baru), `halaman/DetailAcara.vue` |

## Keputusan

| # | Keputusan | Alasan |
| --- | --- | --- |
| R1 | Kolom Tidak hadir dan Masih ragu dibuang dari daftar acara | Daftar dipakai untuk memilih acara; rinciannya ada di rekap detail. Menghapus kolom juga menghapus satuan campuran orang/jawaban di satu tabel |
| R2 | Lencana `-lt` Tabler tetap dipakai | Diukur di Tabler 1.8.1: semua lencana dan avatar ≥ 4,59:1 (terang dan gelap), lolos WCAG AA |
| R3 | Lebar batang rekap lewat `:style` | CSP `style-src 'self'` hanya memblokir atribut `style` di HTML, bukan CSSOM; diuji dengan CSP produksi, tanpa galat konsol |
| R4 | Tanpa dependensi baru | Sama dengan K8 di rencana sebelumnya |

Yang diganti dari Fase 2 rencana sebelumnya (felicidad126/mengundang-api#6): angka bersatuan di setiap
sel daftar acara (kini satuan di judul kolom), dua kartu bersatuan Tidak hadir dan Masih ragu (kini satu
kartu rekap), baris "Tag undangan · Salin tag" (kini tombol di kepala halaman), dan tombol WhatsApp
selebar baris di HP (kini selebar isinya, tetap 44 px tingginya).

## Verifikasi (10 Desember 2026)

- `pnpm lint`, `pnpm build` (termasuk `vue-tsc`), dan `pnpm test` (111 uji, PostgreSQL 16 lokal) lulus.
- Skrip pemeriksa di luar repo (Playwright, `dist/portal` dengan API tiruan dan CSP produksi), 32 pemeriksaan
  lulus di 375 px dan 1440 px: batang rekap terisi, kode huruf kecil, "Salin tag undangan" menyalin tag yang
  benar, panah kiri/kanan dan fokus di tab, fokus pindah ke tombol hapus berikutnya setelah RSVP dihapus,
  pemberitahuan hapus tampil, target WhatsApp dan hapus ≥ 44 px, tombol ucapan ≥ 40 px dan bernama,
  saringan/zona/CSV satu baris di HP, tanpa geser samping, tanpa galat konsol.
- Tinggi halaman di HP (375 px): detail acara dengan 120 RSVP 21.219 → 19.183 px; tab ucapan 23 ucapan
  4.452 → 3.425 px.

## Tindakan pemilik

- Setelah PR di-merge dan image terbit: rilis seperti biasa (`docs/operasi.md`, "Rilis versi baru").
  Tidak ada migrasi.
- **Selesai 10 Desember 2026:** dirilis dari `fd1e448`, image
  `ghcr.io/felicidad126/mengundang-api@sha256:6d964e6f5ffe5f7cb8ab125902521b44a971fee4a15f3f3f72c62bce89648557`.
  Backup sebelum `up`: `mengundang-produksi-20261210T120247Z.tar.gpg`; digest image sebelumnya
  dicatat di server (`/root/mengundang-digest-sebelum-pr9.txt`) untuk batal rilis. Hasil: job
  `migrate` mencetak "Skema sudah terbaru" (`0003_zona_acara` sudah terpasang 8 Desember), `api`
  healthy, `/api/health` ok. nginx tidak dipasang ulang karena `deploy/` tidak berubah. Diperiksa dari
  luar: portal yang tersaji sama dengan hasil build `main` (`index-DNgdAMvO.js`) dan memuat teks baru
  ("Tamu hadir", "Salin tag undangan", "jawaban RSVP").
- Batal rilis cukup dengan mengembalikan digest sebelumnya lalu `$DC up -d --wait`; tidak ada migrasi
  yang perlu dibatalkan.
