import { afterAll, describe, expect, it } from 'vitest';
import { jalankanMigrasi, MigrasiDitolak } from '../src/db/jalankan-migrasi.js';
import { MIGRASI } from '../src/db/migrasi.js';
import { buatPool } from '../src/db/pool.js';
import { poolAplikasi, urlUji } from './bantu.js';

function urlDatabase(nama: string): string {
  const u = new URL(urlUji());
  u.pathname = `/${nama}`;
  return u.toString();
}

const SEMUA_VERSI = ['0001_awal', '0002_portal_admin', '0003_zona_acara'];

describe('migrasi', () => {
  it('naik, turun, lalu naik lagi di database kosong', async () => {
    const nama = `mengundang_uji_migrasi_${process.pid}`;
    const admin = buatPool(urlUji(), { max: 1 });
    await admin.query(`DROP DATABASE IF EXISTS ${nama}`);
    await admin.query(`CREATE DATABASE ${nama}`);
    const pool = buatPool(urlDatabase(nama), { max: 1 });
    const tabel = async () =>
      (
        await pool.query<{ t: string }>(
          "SELECT tablename AS t FROM pg_tables WHERE schemaname = 'public' ORDER BY 1",
        )
      ).rows.map((r) => r.t);
    try {
      expect((await jalankanMigrasi(pool, 'naik')).diterapkan).toEqual(SEMUA_VERSI);
      expect(await tabel()).toEqual(['acara', 'admin', 'rsvp', 'sesi_admin', 'skema_migrasi', 'ucapan']);
      expect((await jalankanMigrasi(pool, 'naik')).diterapkan).toEqual([]);

      // Pengaman: tanpa konfirmasi atau dengan versi lain, ditolak dan skema utuh.
      await expect(jalankanMigrasi(pool, 'turun')).rejects.toThrow(MigrasiDitolak);
      await expect(jalankanMigrasi(pool, 'turun', undefined, { konfirmasi: '0001_awal' })).rejects.toThrow(
        '--konfirmasi 0003_zona_acara',
      );
      // Zona acara bisa dibaca ulang dari jam batas RSVP, jadi 0003 dibatalkan tanpa --hapus-semua-data.
      expect((await jalankanMigrasi(pool, 'turun', undefined, { konfirmasi: '0003_zona_acara' })).dibatalkan).toEqual([
        '0003_zona_acara',
      ]);
      await expect(jalankanMigrasi(pool, 'turun', undefined, { konfirmasi: '0001_awal' })).rejects.toThrow(
        '--konfirmasi 0002_portal_admin',
      );
      // Akun admin ikut hilang bila 0002 dibatalkan.
      await pool.query("INSERT INTO admin (email, nama, hash_sandi) VALUES ('a@b.c', 'A', 'scrypt$x')");
      await expect(jalankanMigrasi(pool, 'turun', undefined, { konfirmasi: '0002_portal_admin' })).rejects.toThrow('1 baris data');
      expect(
        (await jalankanMigrasi(pool, 'turun', undefined, { konfirmasi: '0002_portal_admin', hapusSemuaData: true })).dibatalkan,
      ).toEqual(['0002_portal_admin']);
      expect(await tabel()).toEqual(['acara', 'rsvp', 'skema_migrasi', 'ucapan']);
      await expect(jalankanMigrasi(pool, 'turun', undefined, { konfirmasi: '0002_lain' })).rejects.toThrow('--konfirmasi 0001_awal');
      // Masih ada data: ditolak tanpa --hapus-semua-data.
      await pool.query("INSERT INTO acara (slug, nama, tanggal_acara) VALUES ('ada-data', 'A', current_date)");
      await expect(jalankanMigrasi(pool, 'turun', undefined, { konfirmasi: '0001_awal' })).rejects.toThrow('1 baris data');
      expect(await tabel()).toEqual(['acara', 'rsvp', 'skema_migrasi', 'ucapan']);
      expect((await jalankanMigrasi(pool, 'turun', undefined, { konfirmasi: '0001_awal', hapusSemuaData: true })).dibatalkan).toEqual(['0001_awal']);
      expect(await tabel()).toEqual(['skema_migrasi']);
      expect((await jalankanMigrasi(pool, 'naik')).diterapkan).toEqual(SEMUA_VERSI);

      await pool.query("INSERT INTO skema_migrasi (versi) VALUES ('9999_dari_masa_depan')");
      await expect(jalankanMigrasi(pool, 'naik')).rejects.toThrow('tidak dikenal');
    } finally {
      await pool.end();
      await admin.query(`DROP DATABASE IF EXISTS ${nama} WITH (FORCE)`);
      await admin.end();
    }
  });

  it('0003 mengisi zona acara lama dari jam batas RSVP-nya', async () => {
    const nama = `mengundang_uji_zona_${process.pid}`;
    const admin = buatPool(urlUji(), { max: 1 });
    await admin.query(`DROP DATABASE IF EXISTS ${nama}`);
    await admin.query(`CREATE DATABASE ${nama}`);
    const pool = buatPool(urlDatabase(nama), { max: 1 });
    try {
      await jalankanMigrasi(pool, 'naik', MIGRASI.slice(0, 2));
      // Batas selalu pukul 00.00 hari berikutnya di zona acara: 17 UTC = WIB, 16 = WITA, 15 = WIT.
      await pool.query(`
        INSERT INTO acara (slug, nama, tanggal_acara, batas_rsvp) VALUES
          ('wib', 'A', '2099-12-12', '2099-12-12T17:00:00Z'),
          ('wita', 'A', '2099-12-12', '2099-12-05T16:00:00Z'),
          ('wit', 'A', '2099-12-12', '2099-12-12T15:00:00Z'),
          ('tanpa-batas', 'A', '2099-12-12', NULL),
          ('jam-lain', 'A', '2099-12-12', '2099-12-12T12:30:00Z')`);
      expect((await jalankanMigrasi(pool, 'naik')).diterapkan).toEqual(['0003_zona_acara']);
      const { rows } = await pool.query<{ slug: string; zona: string }>('SELECT slug, zona FROM acara ORDER BY slug');
      expect(Object.fromEntries(rows.map((r) => [r.slug, r.zona]))).toEqual({
        'jam-lain': 'Asia/Jakarta',
        'tanpa-batas': 'Asia/Jakarta',
        wib: 'Asia/Jakarta',
        wit: 'Asia/Jayapura',
        wita: 'Asia/Makassar',
      });
      // Penulis lama (API versi sebelumnya selama rilis) tetap bisa membuat acara tanpa zona.
      await pool.query("INSERT INTO acara (slug, nama, tanggal_acara) VALUES ('versi-lama', 'A', '2099-12-12')");
      expect((await pool.query("SELECT zona FROM acara WHERE slug = 'versi-lama'")).rows[0].zona).toBe('Asia/Jakarta');
    } finally {
      await pool.end();
      await admin.query(`DROP DATABASE IF EXISTS ${nama} WITH (FORCE)`);
      await admin.end();
    }
  });
});

describe('hak peran aplikasi (mengundang_app)', () => {
  const pool = poolAplikasi();
  afterAll(() => pool.end());

  it('boleh membaca acara dan menulis ucapan/RSVP', async () => {
    await expect(pool.query('SELECT count(*) FROM acara')).resolves.toBeTruthy();
    await expect(pool.query('SELECT count(*) FROM rsvp')).resolves.toBeTruthy();
  });

  // Portal admin (0002): membuat/menghapus acara dan menyembunyikan ucapan, tidak lebih.
  it('boleh mengerjakan pekerjaan portal admin', async () => {
    await expect(pool.query("INSERT INTO acara (slug, nama, tanggal_acara) VALUES ('hak-uji', 'x', current_date)")).resolves.toBeTruthy();
    await expect(pool.query("SELECT id FROM acara WHERE slug = 'hak-uji' FOR UPDATE")).resolves.toBeTruthy();
    await expect(pool.query('UPDATE ucapan SET tampil = tampil WHERE false')).resolves.toBeTruthy();
    await expect(pool.query("DELETE FROM acara WHERE slug = 'hak-uji'")).resolves.toBeTruthy();
  });

  it.each([
    ['UPDATE acara SET slug = slug', 'permission denied'],
    ['UPDATE ucapan SET pesan = pesan', 'permission denied'],
    ["INSERT INTO admin (email, nama, hash_sandi) VALUES ('a@b.c', 'A', 'scrypt$x')", 'permission denied'],
    ['UPDATE admin SET email = email', 'permission denied'],
    ['DELETE FROM admin', 'permission denied'],
    ['UPDATE sesi_admin SET admin_id = admin_id', 'permission denied'],
    ['DROP TABLE ucapan', 'must be owner'],
    ['ALTER TABLE rsvp ADD COLUMN x int', 'must be owner'],
    ['CREATE TABLE coba (id int)', 'permission denied'],
    ['SELECT * FROM skema_migrasi', 'permission denied'],
  ])('ditolak: %s', async (sql, pesan) => {
    await expect(pool.query(sql)).rejects.toThrow(pesan);
  });
});
