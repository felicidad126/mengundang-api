// Akun dan sesi admin portal. Akun dibuat, direset, dan dihapus lewat perintah CLI (peran pemilik
// database); API (peran mengundang_app) hanya memeriksa login, mengelola sesi, dan mengganti kata
// sandi akun yang sedang masuk.
import { createHash, randomBytes } from 'node:crypto';
import type pg from 'pg';
import { GalatAdmin } from './admin.js';
import { cocokSandi, cocokSandiPengganti, hashSandi, periksaSandiBaru } from './sandi.js';

/** Salah kata sandi berturut-turut sebelum akun dikunci sementara. */
export const BATAS_GAGAL_MASUK = 10;
export const LAMA_KUNCI_MENIT = 15;
/** Sesi berakhir setelah sekian jam tanpa aktivitas, dan paling lama sekian hari sejak masuk. */
export const SESI_DIAM_JAM = 24;
export const SESI_MAKS_HARI = 7;
/** terakhir_aktif diperbarui paling sering sekali per sekian menit (hemat tulis). */
const SEGARKAN_SESI_MENIT = 5;

const POLA_EMAIL = /^[^@\s]+@[^@\s]+$/;

export interface Admin {
  id: number;
  email: string;
  nama: string;
}

export function rapikanEmail(email: string): string {
  return email.trim().toLowerCase();
}

function hashToken(token: string): Buffer {
  return createHash('sha256').update(token).digest();
}

// ---------- Perintah CLI (peran pemilik) ----------

export async function buatAdmin(pool: pg.Pool, a: { email: string; nama: string; sandi: string }): Promise<Admin> {
  const email = rapikanEmail(a.email);
  const nama = a.nama.trim();
  if (!POLA_EMAIL.test(email) || email.length > 254) throw new GalatAdmin('email tidak valid');
  if (!nama || nama.length > 80) throw new GalatAdmin('nama wajib diisi (paling banyak 80 karakter)');
  const salah = periksaSandiBaru(a.sandi);
  if (salah) throw new GalatAdmin(salah);
  try {
    const { rows } = await pool.query<Admin>(
      'INSERT INTO admin (email, nama, hash_sandi) VALUES ($1, $2, $3) RETURNING id, email, nama',
      [email, nama, await hashSandi(a.sandi)],
    );
    return rows[0]!;
  } catch (e) {
    if ((e as { code?: string }).code === '23505') throw new GalatAdmin(`email ${email} sudah terdaftar`);
    throw e;
  }
}

/** Reset kata sandi oleh pemilik server: membuka kunci dan mengakhiri semua sesi akun itu. */
export async function resetSandiAdmin(pool: pg.Pool, email: string, sandi: string): Promise<void> {
  const salah = periksaSandiBaru(sandi);
  if (salah) throw new GalatAdmin(salah);
  const hash = await hashSandi(sandi);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query<{ id: number }>(
      'UPDATE admin SET hash_sandi = $2, gagal_masuk = 0, terkunci_sampai = NULL WHERE email = $1 RETURNING id',
      [rapikanEmail(email), hash],
    );
    if (!rows[0]) throw new GalatAdmin(`admin ${email} tidak ditemukan`);
    await client.query('DELETE FROM sesi_admin WHERE admin_id = $1', [rows[0].id]);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

export async function daftarAdmin(pool: pg.Pool) {
  const { rows } = await pool.query<{
    email: string;
    nama: string;
    dibuat: Date;
    terkunci_sampai: Date | null;
    sesi: number;
  }>(
    `SELECT a.email, a.nama, a.dibuat,
            CASE WHEN a.terkunci_sampai > now() THEN a.terkunci_sampai END AS terkunci_sampai,
            (SELECT count(*)::int FROM sesi_admin s WHERE s.admin_id = a.id) AS sesi
       FROM admin a
      ORDER BY a.email`,
  );
  return rows;
}

export async function hapusAdmin(pool: pg.Pool, email: string): Promise<void> {
  const { rowCount } = await pool.query('DELETE FROM admin WHERE email = $1', [rapikanEmail(email)]);
  if (!rowCount) throw new GalatAdmin(`admin ${email} tidak ditemukan`);
}

// ---------- Login dan sesi (API) ----------

export type HasilMasuk =
  | { ok: true; admin: Admin; token: string }
  | { ok: false; alasan: 'salah' }
  | { ok: false; alasan: 'terkunci'; sampai: Date };

export async function masuk(pool: pg.Pool, emailMentah: string, sandi: string): Promise<HasilMasuk> {
  const email = rapikanEmail(emailMentah);
  const { rows } = await pool.query<Admin & { hash_sandi: string; terkunci_sampai: Date | null }>(
    `SELECT id, email, nama, hash_sandi,
            CASE WHEN terkunci_sampai > now() THEN terkunci_sampai END AS terkunci_sampai
       FROM admin WHERE email = $1`,
    [email],
  );
  const akun = rows[0];
  if (!akun) {
    await cocokSandiPengganti(sandi);
    return { ok: false, alasan: 'salah' };
  }
  if (akun.terkunci_sampai) return { ok: false, alasan: 'terkunci', sampai: akun.terkunci_sampai };

  if (!(await cocokSandi(sandi, akun.hash_sandi))) {
    // Hitungan dimulai lagi dari 1 bila kunci sebelumnya sudah lewat.
    const { rows: hasil } = await pool.query<{ terkunci_sampai: Date | null }>(
      `UPDATE admin
          SET gagal_masuk = LEAST(CASE WHEN terkunci_sampai <= now() THEN 1 ELSE gagal_masuk + 1 END, 1000),
              terkunci_sampai = CASE
                WHEN (CASE WHEN terkunci_sampai <= now() THEN 1 ELSE gagal_masuk + 1 END) >= $2
                THEN now() + make_interval(mins => $3)
              END
        WHERE id = $1
        RETURNING terkunci_sampai`,
      [akun.id, BATAS_GAGAL_MASUK, LAMA_KUNCI_MENIT],
    );
    const sampai = hasil[0]?.terkunci_sampai;
    return sampai ? { ok: false, alasan: 'terkunci', sampai } : { ok: false, alasan: 'salah' };
  }

  await pool.query('UPDATE admin SET gagal_masuk = 0, terkunci_sampai = NULL WHERE id = $1 AND gagal_masuk > 0', [akun.id]);
  const token = randomBytes(32).toString('base64url');
  await pool.query('INSERT INTO sesi_admin (hash_token, admin_id) VALUES ($1, $2)', [hashToken(token), akun.id]);
  return { ok: true, admin: { id: akun.id, email: akun.email, nama: akun.nama }, token };
}

/** Admin pemilik sesi yang masih berlaku; null bila token tidak dikenal atau sesi sudah berakhir. */
export async function cariSesi(pool: pg.Pool, token: string): Promise<Admin | null> {
  const { rows } = await pool.query<Admin & { segarkan: boolean }>(
    `SELECT a.id, a.email, a.nama, s.terakhir_aktif < now() - make_interval(mins => $4) AS segarkan
       FROM sesi_admin s
       JOIN admin a ON a.id = s.admin_id
      WHERE s.hash_token = $1
        AND s.terakhir_aktif > now() - make_interval(hours => $2)
        AND s.dibuat > now() - make_interval(days => $3)`,
    [hashToken(token), SESI_DIAM_JAM, SESI_MAKS_HARI, SEGARKAN_SESI_MENIT],
  );
  const baris = rows[0];
  if (!baris) return null;
  if (baris.segarkan) {
    await pool.query('UPDATE sesi_admin SET terakhir_aktif = now() WHERE hash_token = $1', [hashToken(token)]);
  }
  return { id: baris.id, email: baris.email, nama: baris.nama };
}

export async function akhiriSesi(pool: pg.Pool, token: string): Promise<void> {
  await pool.query('DELETE FROM sesi_admin WHERE hash_token = $1', [hashToken(token)]);
}

/**
 * Ganti kata sandi oleh admin yang sedang masuk. Sesi lain milik akun itu diakhiri; sesi yang
 * dipakai sekarang tetap berlaku. Mengembalikan pesan galat untuk manusia, atau null bila berhasil.
 */
export async function gantiSandi(
  pool: pg.Pool,
  adminId: number,
  tokenSekarang: string,
  sandiLama: string,
  sandiBaru: string,
): Promise<string | null> {
  const { rows } = await pool.query<{ hash_sandi: string }>('SELECT hash_sandi FROM admin WHERE id = $1', [adminId]);
  if (!rows[0] || !(await cocokSandi(sandiLama, rows[0].hash_sandi))) return 'Kata sandi lama salah.';
  const salah = periksaSandiBaru(sandiBaru);
  if (salah) return salah;
  if (sandiBaru === sandiLama) return 'Kata sandi baru harus berbeda dari yang lama.';
  const hash = await hashSandi(sandiBaru);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('UPDATE admin SET hash_sandi = $2 WHERE id = $1', [adminId, hash]);
    await client.query('DELETE FROM sesi_admin WHERE admin_id = $1 AND hash_token <> $2', [adminId, hashToken(tokenSekarang)]);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
  return null;
}

/** Dijalankan bersama retensi harian. */
export async function hapusSesiKedaluwarsa(pool: pg.Pool): Promise<number> {
  const { rowCount } = await pool.query(
    `DELETE FROM sesi_admin
      WHERE terakhir_aktif <= now() - make_interval(hours => $1)
         OR dibuat <= now() - make_interval(days => $2)`,
    [SESI_DIAM_JAM, SESI_MAKS_HARI],
  );
  return rowCount ?? 0;
}
