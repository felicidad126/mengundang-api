// Hash kata sandi admin dengan scrypt dari node:crypto (tanpa dependensi tambahan).
// Format tersimpan: scrypt$<log2 N>$<r>$<p>$<garam base64url>$<hash base64url>, supaya parameter
// bisa dinaikkan kelak tanpa membuat hash lama tidak terbaca.
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

const LOG2_N = 15;
const R = 8;
const P = 1;
const PANJANG_HASH = 32;
const PANJANG_GARAM = 16;

export const SANDI_MIN = 12;
export const SANDI_MAX = 128;

function jalankanScrypt(sandi: string, garam: Buffer, opsi: ScryptOptions): Promise<Buffer> {
  // Memori scrypt = 128 * N * r; N = 2^15, r = 8 → 32 MiB. maxmem dilonggarkan dua kali lipat.
  const maxmem = 2 * 128 * (opsi.N ?? 0) * (opsi.r ?? 0) + 1024 * 1024;
  return new Promise((resolve, reject) => {
    scrypt(sandi.normalize('NFC'), garam, PANJANG_HASH, { ...opsi, maxmem }, (err, hasil) =>
      err ? reject(err) : resolve(hasil),
    );
  });
}

/** Pesan untuk manusia bila kata sandi baru tidak memenuhi syarat; null bila memenuhi. */
export function periksaSandiBaru(sandi: string): string | null {
  const panjang = [...sandi].length;
  if (panjang < SANDI_MIN) return `Kata sandi minimal ${SANDI_MIN} karakter.`;
  if (panjang > SANDI_MAX) return `Kata sandi paling banyak ${SANDI_MAX} karakter.`;
  if (sandi.trim() !== sandi) return 'Kata sandi tidak boleh diawali atau diakhiri spasi.';
  return null;
}

export async function hashSandi(sandi: string): Promise<string> {
  const garam = randomBytes(PANJANG_GARAM);
  const hash = await jalankanScrypt(sandi, garam, { N: 2 ** LOG2_N, r: R, p: P });
  return ['scrypt', LOG2_N, R, P, garam.toString('base64url'), hash.toString('base64url')].join('$');
}

/** Membandingkan dalam waktu tetap. Hash yang rusak dianggap tidak cocok. */
export async function cocokSandi(sandi: string, tersimpan: string): Promise<boolean> {
  const bagian = tersimpan.split('$');
  if (bagian.length !== 6 || bagian[0] !== 'scrypt') return false;
  const [log2n, r, p] = bagian.slice(1, 4).map(Number);
  if (!Number.isInteger(log2n) || !Number.isInteger(r) || !Number.isInteger(p)) return false;
  if (log2n! < 10 || log2n! > 20 || r! < 1 || r! > 32 || p! < 1 || p! > 4) return false;
  const garam = Buffer.from(bagian[4]!, 'base64url');
  const harapan = Buffer.from(bagian[5]!, 'base64url');
  if (garam.length < 8 || harapan.length !== PANJANG_HASH) return false;
  const hasil = await jalankanScrypt(sandi, garam, { N: 2 ** log2n!, r: r!, p: p! });
  return timingSafeEqual(hasil, harapan);
}

let hashPengganti: Promise<string> | undefined;

/**
 * Dipakai saat email tidak terdaftar: tetap menghitung scrypt supaya lama jawaban tidak
 * membocorkan email mana yang terdaftar.
 */
export async function cocokSandiPengganti(sandi: string): Promise<false> {
  hashPengganti ??= hashSandi(randomBytes(24).toString('base64url'));
  await cocokSandi(sandi, await hashPengganti);
  return false;
}
