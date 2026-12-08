# mengundang-api

API RSVP dan buku ucapan untuk undangan digital **Mengundang by Helonoia**
([katalog](https://invitation.helonoia.com/), repo situs
[`felicidad126.github.io`](https://github.com/felicidad126/felicidad126.github.io)).

Undangan klien (tema dengan tag `<meta name="acara" content="<slug>">`) mengirim RSVP dan ucapan
tamu ke API ini lewat `/acara.js` di situs. Demo tema di katalog tidak memanggil API sama sekali.

## Endpoint

| Metode | Jalur | Isi |
| --- | --- | --- |
| GET | `/api/health` | status aplikasi dan database |
| GET | `/api/acara/:slug/ucapan?batas=20&sebelum=<id>` | ucapan yang tampil, terbaru dulu, berhalaman |
| POST | `/api/acara/:slug/ucapan` | `{ nama ≤ 80, pesan ≤ 500 }`; 409 bila ucapan sama dalam 10 menit, 429 bila batas per acara per jam tercapai |
| PUT | `/api/acara/:slug/rsvp` | `{ perangkat_id (uuid), nama, kehadiran: hadir/tidak/ragu, jumlah 1–10?, telepon?, pesan? }`; satu jawaban per perangkat per acara; 403 setelah batas RSVP; 429 bila perangkat baru melewati batas per acara per jam |

Galat selalu berbentuk `{ "galat": "<kode>", "pesan": "<teks untuk tamu>" }`, ditambah `"kolom"` bila
galatnya milik satu kolom isian (mis. isian tidak valid). Permintaan tulis dari browser hanya
diterima dari origin di `ASAL_DIIZINKAN` dan harus JSON. Pembatasan laju ada di nginx.
Belum ada endpoint untuk mempelai (portal customer menyusul).

### Portal admin

Admin Helonoia mengelola acara, RSVP, dan ucapan di `/admin/` (Vue 3 + Tabler, disajikan API ini)
atau lewat perintah CLI. Akun dibuat dengan `admin:buat` ([`docs/operasi.md`](docs/operasi.md#portal-admin)).

| Metode | Jalur | Isi |
| --- | --- | --- |
| POST | `/api/admin/masuk` | `{ email, sandi }` → cookie sesi; 401 bila salah, 429 bila akun terkunci |
| POST | `/api/admin/keluar` | akhiri sesi |
| GET | `/api/admin/saya` | akun yang sedang masuk |
| PUT | `/api/admin/sandi` | `{ sandi_lama, sandi_baru }`; sesi di perangkat lain diakhiri |
| GET, POST | `/api/admin/acara` | semua acara dengan rekap; buat acara `{ slug, nama, tanggal, batas_rsvp?, zona }` → acara + tag; 400 dengan `kolom: "slug"` bila slug sudah dipakai |
| GET, DELETE | `/api/admin/acara/:slug` | satu acara; hapus beserta RSVP dan ucapannya (`{ konfirmasi: "<slug>" }`) |
| GET | `/api/admin/acara/:slug/rsvp`, `…/rsvp.csv?zona=` | semua RSVP termasuk nomor WhatsApp; CSV yang sama dengan `rsvp:ekspor` |
| DELETE | `/api/admin/rsvp/:id` | hapus satu RSVP |
| GET | `/api/admin/acara/:slug/ucapan` | semua ucapan, termasuk yang disembunyikan |
| PATCH | `/api/admin/ucapan/:id` | `{ tampil }`: sembunyikan atau tampilkan lagi |

Selain `masuk`, semua butuh cookie `mengundang_admin` (HttpOnly, SameSite=Strict, Secure di
produksi; database hanya menyimpan SHA-256-nya). Semua permintaan tulis admin, termasuk `masuk`
dan `keluar`, wajib membawa Origin dari `ASAL_DIIZINKAN`.

## Susunan

- Node 26 LTS, TypeScript, Fastify, `pg`; migrasi SQL eksplisit dengan jalur turun (`src/db/migrasi.ts`).
- Portal admin di `portal/` (Vue 3, Tabler, Vite): dibangun ke `dist/portal` dan disajikan API di
  `/admin/` dengan CSP ketat. Paket frontend hanya `devDependencies`, jadi tidak masuk image akhir.
- Satu image untuk migrasi, API (termasuk portal), dan perintah admin ([`deploy/Dockerfile`](deploy/Dockerfile)).
- Produksi: [`deploy/compose.yml`](deploy/compose.yml) — database tanpa port host di jaringan internal
  tanpa internet; container aplikasi (`api`, `migrate`, `admin`) hanya-baca, bukan root, tanpa
  capability; `db` dan `backup` memakai image PostgreSQL resmi (start sebagai root, `backup` hanya
  dengan capability CHOWN), keduanya `no-new-privileges`; backup GPG harian.
- Batas tulis: per IP di nginx dan per acara per jam di API; ucapan ganda ditolak.
- Operasi (pasang, rilis, admin, backup, restore, salinan ke VM lokal): [`docs/operasi.md`](docs/operasi.md).
- Rencana dan keputusan: [`plans/pending/rsvp-ucapan.md`](plans/pending/rsvp-ucapan.md).

## Pengembangan

Butuh Node 26, pnpm (versi di `packageManager`), dan PostgreSQL 18 untuk uji.

```bash
pnpm install
pnpm lint
pnpm build
TEST_DATABASE_URL=postgres://pengguna:sandi@localhost:5432/mengundang_uji pnpm test
shellcheck -x deploy/*.sh deploy/scripts/*.sh deploy/salin-backup/*.sh deploy/postgres/init/*.sh
bash deploy/salin-backup/uji-tarik.sh
# Uji asap stack produksi dengan image lokal (butuh Docker, jalankan sebagai root):
docker build -f deploy/Dockerfile -t mengundang-api:lokal . && MENGUNDANG_IMAGE=mengundang-api:lokal bash deploy/uji-asap.sh
```

Uji API memakai PostgreSQL asli dan menjalankan API dengan hak peran `mengundang_app`, sama seperti
di server. CI menjalankan semua langkah di atas di setiap push, dan di `main` menerbitkan image yang
lolos ke GHCR.

Portal admin dengan muat ulang otomatis: jalankan API lokal di port 3000 terhadap database yang sudah
dimigrasi (tanpa `ASAL_DIIZINKAN`, Origin tidak diperiksa di luar production), buat akun, lalu
jalankan Vite. Vite meneruskan `/api` ke API itu.

```bash
pnpm build
DATABASE_URL=postgres://pemilik:sandi@localhost:5432/mengundang_dev node dist/db/migrate.js up
DATABASE_URL=postgres://pemilik:sandi@localhost:5432/mengundang_dev node dist/cli.js admin:buat --email saya@contoh.com --nama Saya
MENGUNDANG_ENV=development PORT=3000 DATABASE_URL=postgres://mengundang_app:sandi@localhost:5432/mengundang_dev node dist/main.js
pnpm dev:portal   # http://localhost:5173/admin/
```
