import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { GalatAdmin } from '../src/admin.js';
import { BATAS_GAGAL_MASUK, buatAdmin, daftarAdmin, hapusAdmin, hapusSesiKedaluwarsa, resetSandiAdmin } from '../src/akun-admin.js';
import { cocokSandi, hashSandi, periksaSandiBaru } from '../src/sandi.js';
import { acaraUji, aplikasiUji, ASAL, kosongkan, PERANGKAT_A, PERANGKAT_B, poolAplikasi, poolPemilik } from './bantu.js';

const pemilik = poolPemilik();
const pool = poolAplikasi();
const app = aplikasiUji(pool);

afterAll(async () => {
  await app.close();
  await pool.end();
  await pemilik.end();
});

beforeEach(async () => {
  await kosongkan(pemilik);
});

const EMAIL = 'mimin@helonoia.com';
const SANDI = 'kuda-lari-di-pantai';

type Metode = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** Permintaan dari portal: membawa cookie sesi dan Origin situs sendiri. */
function minta(metode: Metode, url: string, cookie?: string, payload?: object) {
  return app.inject({
    method: metode,
    url: `/api/admin${url}`,
    payload,
    headers: { origin: ASAL, ...(cookie ? { cookie } : {}) },
  });
}

async function masuk(email = EMAIL, sandi = SANDI) {
  const res = await minta('POST', '/masuk', undefined, { email, sandi });
  const setCookie = String(res.headers['set-cookie'] ?? '');
  return { res, setCookie, cookie: setCookie.split(';')[0]! };
}

async function adminMasuk() {
  await buatAdmin(pemilik, { email: EMAIL, nama: 'Mimin', sandi: SANDI });
  return (await masuk()).cookie;
}

describe('kata sandi', () => {
  it('hash scrypt cocok hanya dengan kata sandi yang sama', async () => {
    const hash = await hashSandi(SANDI);
    expect(hash).toMatch(/^scrypt\$15\$8\$1\$[\w-]+\$[\w-]+$/);
    expect(await hashSandi(SANDI)).not.toBe(hash);
    expect(await cocokSandi(SANDI, hash)).toBe(true);
    expect(await cocokSandi(`${SANDI}!`, hash)).toBe(false);
    for (const rusak of ['', 'scrypt$x', 'bcrypt$15$8$1$a$b', hash.replace('$15$', '$40$'), hash.slice(0, -4)]) {
      expect(await cocokSandi(SANDI, rusak), rusak).toBe(false);
    }
  });

  it('syarat kata sandi baru', () => {
    expect(periksaSandiBaru('pendek')).toMatch('minimal 12');
    expect(periksaSandiBaru(' spasi-di-depan')).toMatch('spasi');
    expect(periksaSandiBaru('x'.repeat(129))).toMatch('128');
    expect(periksaSandiBaru(SANDI)).toBeNull();
  });
});

describe('perintah admin:*', () => {
  it('membuat, mendaftar, dan menghapus akun', async () => {
    const a = await buatAdmin(pemilik, { email: ' Mimin@Helonoia.com ', nama: ' Mimin ', sandi: SANDI });
    expect(a).toMatchObject({ email: EMAIL, nama: 'Mimin' });
    await expect(buatAdmin(pemilik, { email: EMAIL, nama: 'Lagi', sandi: SANDI })).rejects.toThrow('sudah terdaftar');
    for (const salah of [{ email: 'bukan-email' }, { nama: ' ' }, { sandi: 'pendek' }]) {
      await expect(buatAdmin(pemilik, { email: 'b@helonoia.com', nama: 'B', sandi: SANDI, ...salah })).rejects.toBeInstanceOf(GalatAdmin);
    }
    expect(await daftarAdmin(pemilik)).toEqual([expect.objectContaining({ email: EMAIL, sesi: 0, terkunci_sampai: null })]);
    await hapusAdmin(pemilik, EMAIL);
    await expect(hapusAdmin(pemilik, EMAIL)).rejects.toThrow('tidak ditemukan');
  });

  it('reset kata sandi membuka kunci dan mengakhiri semua sesi', async () => {
    const cookie = await adminMasuk();
    await pemilik.query("UPDATE admin SET gagal_masuk = 10, terkunci_sampai = now() + interval '1 hour'");
    await resetSandiAdmin(pemilik, EMAIL, 'kata-sandi-yang-baru');
    expect((await minta('GET', '/saya', cookie)).statusCode).toBe(401);
    expect((await masuk(EMAIL, SANDI)).res.statusCode).toBe(401);
    expect((await masuk(EMAIL, 'kata-sandi-yang-baru')).res.statusCode).toBe(200);
    await expect(resetSandiAdmin(pemilik, 'tidak@ada.id', 'kata-sandi-yang-baru')).rejects.toThrow('tidak ditemukan');
  });
});

describe('masuk dan sesi', () => {
  it('masuk memberi cookie HttpOnly SameSite=Strict khusus /api/admin', async () => {
    await buatAdmin(pemilik, { email: EMAIL, nama: 'Mimin', sandi: SANDI });
    const { res, setCookie, cookie } = await masuk('MIMIN@helonoia.com');
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ admin: { email: EMAIL, nama: 'Mimin' } });
    expect(setCookie).toMatch(/^mengundang_admin=[\w-]{43}; Path=\/api\/admin; Max-Age=604800; HttpOnly; SameSite=Strict$/);
    // Token disimpan sebagai hash, bukan apa adanya.
    const token = cookie.split('=')[1]!;
    const { rows } = await pemilik.query<{ cocok: boolean }>(
      "SELECT hash_token = sha256(convert_to($1, 'UTF8')) AS cocok FROM sesi_admin",
      [token],
    );
    expect(rows).toEqual([{ cocok: true }]);

    const saya = await minta('GET', '/saya', cookie);
    expect(saya.statusCode).toBe(200);
    expect(saya.json()).toEqual({ admin: { email: EMAIL, nama: 'Mimin' } });
    expect(saya.headers['cache-control']).toBe('no-store');
  });

  it('email tidak terdaftar dan kata sandi salah dijawab sama', async () => {
    await buatAdmin(pemilik, { email: EMAIL, nama: 'Mimin', sandi: SANDI });
    const tidakAda = await masuk('tidak@ada.id');
    const salah = await masuk(EMAIL, 'kata-sandi-salah');
    expect(tidakAda.res.statusCode).toBe(401);
    expect(salah.res.statusCode).toBe(401);
    expect(tidakAda.res.json()).toEqual(salah.res.json());
    expect(tidakAda.setCookie).toBe('');
  });

  it(`terkunci ${BATAS_GAGAL_MASUK} kali salah berturut-turut, walau kata sandi berikutnya benar`, async () => {
    await buatAdmin(pemilik, { email: EMAIL, nama: 'Mimin', sandi: SANDI });
    for (let i = 1; i < BATAS_GAGAL_MASUK; i++) expect((await masuk(EMAIL, 'salah-salah-salah')).res.statusCode).toBe(401);
    const ke10 = await masuk(EMAIL, 'salah-salah-salah');
    expect(ke10.res.statusCode).toBe(429);
    expect(ke10.res.json()).toMatchObject({ galat: 'akun_terkunci', pesan: expect.stringContaining('15 menit') });
    expect(Number(ke10.res.headers['retry-after'])).toBeGreaterThan(800);
    expect((await masuk()).res.statusCode).toBe(429);

    // Setelah kunci lewat, hitungan mulai lagi dari 1 dan kata sandi benar diterima.
    await pemilik.query("UPDATE admin SET terkunci_sampai = now() - interval '1 second'");
    expect((await masuk(EMAIL, 'salah-salah-salah')).res.statusCode).toBe(401);
    expect((await pemilik.query('SELECT gagal_masuk FROM admin')).rows[0].gagal_masuk).toBe(1);
    expect((await masuk()).res.statusCode).toBe(200);
    expect((await pemilik.query('SELECT gagal_masuk FROM admin')).rows[0].gagal_masuk).toBe(0);
  });

  it('tanpa sesi, dengan token palsu, atau sesi kedaluwarsa: 401', async () => {
    const cookie = await adminMasuk();
    expect((await minta('GET', '/acara')).statusCode).toBe(401);
    const palsu = await minta('GET', '/acara', `mengundang_admin=${'a'.repeat(43)}`);
    expect(palsu.statusCode).toBe(401);
    expect(palsu.headers['set-cookie']).toMatch(/^mengundang_admin=; .*Max-Age=0/);

    await pemilik.query("UPDATE sesi_admin SET terakhir_aktif = now() - interval '25 hours'");
    expect((await minta('GET', '/acara', cookie)).statusCode).toBe(401);
    expect(await hapusSesiKedaluwarsa(pemilik)).toBe(1);

    const baru = (await masuk()).cookie;
    await pemilik.query("UPDATE sesi_admin SET dibuat = now() - interval '8 days'");
    expect((await minta('GET', '/acara', baru)).statusCode).toBe(401);
  });

  it('keluar mengakhiri sesi', async () => {
    const cookie = await adminMasuk();
    const keluar = await minta('POST', '/keluar', cookie);
    expect(keluar.statusCode).toBe(204);
    expect(keluar.headers['set-cookie']).toMatch(/Max-Age=0/);
    expect((await minta('GET', '/saya', cookie)).statusCode).toBe(401);
    expect((await pemilik.query('SELECT count(*)::int AS n FROM sesi_admin')).rows[0].n).toBe(0);
  });

  it('ganti kata sandi mengakhiri sesi lain, sesi sekarang tetap berlaku', async () => {
    const cookie = await adminMasuk();
    const lain = (await masuk()).cookie;
    expect((await minta('PUT', '/sandi', cookie, { sandi_lama: 'salah-salah-salah', sandi_baru: 'sandi-baru-yang-panjang' })).json()).toMatchObject({
      pesan: 'Kata sandi lama salah.',
    });
    expect((await minta('PUT', '/sandi', cookie, { sandi_lama: SANDI, sandi_baru: 'pendek' })).statusCode).toBe(400);
    expect((await minta('PUT', '/sandi', cookie, { sandi_lama: SANDI, sandi_baru: 'sandi-baru-yang-panjang' })).statusCode).toBe(204);
    expect((await minta('GET', '/saya', cookie)).statusCode).toBe(200);
    expect((await minta('GET', '/saya', lain)).statusCode).toBe(401);
    expect((await masuk(EMAIL, 'sandi-baru-yang-panjang')).res.statusCode).toBe(200);
  });

  it('permintaan tulis tanpa Origin atau dari origin lain ditolak, walau membawa cookie', async () => {
    const cookie = await adminMasuk();
    for (const headers of [{ cookie }, { cookie, origin: 'https://jahat.example' }]) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/admin/acara',
        payload: { slug: 'x-y', nama: 'X', tanggal: '2099-01-01', zona: 'Asia/Jakarta' },
        headers,
      });
      expect(res.statusCode).toBe(403);
    }
    expect((await pemilik.query('SELECT count(*)::int AS n FROM acara')).rows[0].n).toBe(0);
  });
});

describe('kelola acara, RSVP, dan ucapan', () => {
  it('membuat acara dan menolak isian salah dengan pesan yang bisa dibaca', async () => {
    const cookie = await adminMasuk();
    const buat = await minta('POST', '/acara', cookie, {
      slug: 'laras-bima',
      nama: 'Laras & Bima',
      tanggal: '2099-12-12',
      batas_rsvp: '2099-12-05',
      zona: 'Asia/Makassar',
    });
    expect(buat.statusCode).toBe(201);
    expect(buat.json()).toEqual({
      tag: '<meta name="acara" content="laras-bima">',
      acara: {
        slug: 'laras-bima',
        nama: 'Laras & Bima',
        tanggal_acara: '2099-12-12',
        batas_rsvp: '2099-12-05T16:00:00.000Z',
        zona: 'Asia/Makassar',
        rsvp: 0,
        hadir_orang: 0,
        tidak: 0,
        ragu: 0,
        ucapan: 0,
      },
    });

    const ganda = await minta('POST', '/acara', cookie, { slug: 'laras-bima', nama: 'Lagi', tanggal: '2099-12-12', zona: 'Asia/Jakarta' });
    expect(ganda.statusCode).toBe(400);
    expect(ganda.json()).toEqual({
      galat: 'tidak_valid',
      pesan: 'Kode acara "laras-bima" sudah dipakai acara lain.',
      kolom: 'slug',
    });

    const batasKosong = await minta('POST', '/acara', cookie, {
      slug: 'tanpa-batas',
      nama: 'A & B',
      tanggal: '2099-12-12',
      batas_rsvp: '',
      zona: 'Asia/Jakarta',
    });
    expect(batasKosong.json().acara).toMatchObject({ batas_rsvp: '2099-12-12T17:00:00.000Z', zona: 'Asia/Jakarta' });

    for (const salah of [{ slug: 'Laras Bima' }, { tanggal: '2099-02-30' }, { zona: 'Bukan/Zona' }, { batas_rsvp: '2099-12-13' }]) {
      const res = await minta('POST', '/acara', cookie, { slug: 'ok', nama: 'A', tanggal: '2099-12-12', zona: 'Asia/Jakarta', ...salah });
      expect(res.statusCode, JSON.stringify(salah)).toBe(400);
      expect(res.json().pesan).toMatch(/\.$/);
    }

    const daftar = await minta('GET', '/acara', cookie);
    expect(daftar.json().acara.map((a: { slug: string }) => a.slug)).toEqual(['laras-bima', 'tanpa-batas']);
    expect((await minta('GET', '/acara/laras-bima', cookie)).json().acara.nama).toBe('Laras & Bima');
    expect((await minta('GET', '/acara/tidak-ada', cookie)).json()).toEqual({
      galat: 'acara_tidak_ditemukan',
      pesan: 'Acara tidak ditemukan.',
    });
  });

  it('RSVP: daftar lengkap, CSV, dan hapus', async () => {
    const cookie = await adminMasuk();
    const id = await acaraUji(pemilik);
    await pemilik.query(
      `INSERT INTO rsvp (acara_id, perangkat_id, nama, kehadiran, jumlah, telepon, pesan) VALUES
         ($1, $2, 'Ani', 'hadir', 2, '6281234567890', 'Sampai jumpa'),
         ($1, $3, 'Budi', 'tidak', NULL, NULL, NULL)`,
      [id, PERANGKAT_A, PERANGKAT_B],
    );
    const daftar = await minta('GET', '/acara/laras-bima/rsvp', cookie);
    expect(daftar.json().rsvp).toEqual([
      expect.objectContaining({ nama: 'Budi', kehadiran: 'tidak', jumlah: null, telepon: null }),
      expect.objectContaining({ nama: 'Ani', kehadiran: 'hadir', jumlah: 2, telepon: '6281234567890', pesan: 'Sampai jumpa' }),
    ]);
    expect((await minta('GET', '/acara/laras-bima', cookie)).json().acara).toMatchObject({ rsvp: 2, hadir_orang: 2, tidak: 1 });

    const csv = await minta('GET', '/acara/laras-bima/rsvp.csv?zona=Asia/Makassar', cookie);
    expect(csv.statusCode).toBe(200);
    expect(csv.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(csv.headers['content-disposition']).toBe('attachment; filename="rsvp-laras-bima.csv"');
    expect(csv.headers['cache-control']).toBe('no-store');
    expect(csv.body).toContain('"Dikirim (Asia/Makassar)"');
    expect(csv.body).toContain('"Ani","Hadir","2","6281234567890"');
    expect((await minta('GET', '/acara/laras-bima/rsvp.csv?zona=Mars/Olympus', cookie)).statusCode).toBe(400);

    const idAni = daftar.json().rsvp[1].id as number;
    expect((await minta('DELETE', `/rsvp/${idAni}`, cookie)).statusCode).toBe(204);
    expect((await minta('DELETE', `/rsvp/${idAni}`, cookie)).statusCode).toBe(404);
    expect((await minta('GET', '/acara/laras-bima/rsvp', cookie)).json().rsvp).toHaveLength(1);
  });

  it('ucapan yang disembunyikan hilang dari undangan, dan bisa ditampilkan lagi', async () => {
    const cookie = await adminMasuk();
    const id = await acaraUji(pemilik);
    const { rows } = await pemilik.query<{ id: number }>(
      "INSERT INTO ucapan (acara_id, nama, pesan) VALUES ($1, 'Spam', 'Beli sekarang') RETURNING id",
      [id],
    );
    const idUcapan = rows[0]!.id;
    expect((await minta('GET', '/acara/laras-bima/ucapan', cookie)).json().ucapan).toEqual([
      expect.objectContaining({ id: idUcapan, nama: 'Spam', tampil: true }),
    ]);
    const publik = () => app.inject({ method: 'GET', url: '/api/acara/laras-bima/ucapan' }).then((r) => r.json().jumlah);

    expect((await minta('PATCH', `/ucapan/${idUcapan}`, cookie, { tampil: false })).statusCode).toBe(204);
    expect(await publik()).toBe(0);
    expect((await minta('PATCH', `/ucapan/${idUcapan}`, cookie, { tampil: true })).statusCode).toBe(204);
    expect(await publik()).toBe(1);
    expect((await minta('PATCH', '/ucapan/999999', cookie, { tampil: false })).statusCode).toBe(404);
  });

  it('menghapus acara butuh slug yang diketik ulang persis', async () => {
    const cookie = await adminMasuk();
    const id = await acaraUji(pemilik);
    await pemilik.query("INSERT INTO ucapan (acara_id, nama, pesan) VALUES ($1, 'Budi', 'Selamat')", [id]);
    const salah = await minta('DELETE', '/acara/laras-bima', cookie, { konfirmasi: 'laras' });
    expect(salah.statusCode).toBe(400);
    expect((await minta('DELETE', '/acara/laras-bima', cookie, { konfirmasi: 'laras-bima' })).json()).toEqual({ rsvp: 0, ucapan: 1 });
    expect((await minta('DELETE', '/acara/laras-bima', cookie, { konfirmasi: 'laras-bima' })).statusCode).toBe(404);
  });
});

describe('halaman portal di /admin/', () => {
  const dir = mkdtempSync(join(tmpdir(), 'portal-'));
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'index.html'), '<!doctype html><title>Portal</title>');
  writeFileSync(join(dir, 'assets', 'app-abc123.js'), 'console.log(1)');
  writeFileSync(join(dir, 'catatan.md'), 'tidak disajikan');
  const portal = aplikasiUji(pool, {}, dir);

  afterAll(async () => {
    await portal.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('menyajikan index untuk rute Vue, aset dengan cache panjang, dan 404 untuk berkas lain', async () => {
    for (const url of ['/admin', '/admin/', '/admin/acara/laras-bima']) {
      const res = await portal.inject({ method: 'GET', url });
      expect(res.statusCode, url).toBe(200);
      expect(res.body).toContain('<title>Portal</title>');
      expect(res.headers['content-type']).toBe('text/html; charset=utf-8');
      expect(res.headers['cache-control']).toBe('no-cache');
      expect(res.headers['content-security-policy']).toContain("script-src 'self'");
      expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
      expect(res.headers['x-frame-options']).toBe('DENY');
    }
    const aset = await portal.inject({ method: 'GET', url: '/admin/assets/app-abc123.js' });
    expect(aset.headers['content-type']).toBe('text/javascript; charset=utf-8');
    expect(aset.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    for (const url of ['/admin/catatan.md', '/admin/assets/tidak-ada.js', '/admin/../package.json', '/admin/%2e%2e/package.json']) {
      expect((await portal.inject({ method: 'GET', url })).statusCode, url).toBe(404);
    }
  });

  it('tanpa hasil build, /admin/ tidak disajikan', async () => {
    expect((await app.inject({ method: 'GET', url: '/admin/' })).statusCode).toBe(404);
  });
});
