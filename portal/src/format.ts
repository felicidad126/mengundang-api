// Format tanggal, waktu, dan label untuk tampilan. Semua dalam bahasa Indonesia.
import type { Kehadiran } from './tipe';

const tanggalPanjang = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const tanggalPendek = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
// Zona waktu perangkat admin, dengan singkatannya (WIB/WITA/WIT).
const waktu = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZoneName: 'short',
});

const dariTanggal = (yyyyMmDd: string) => new Date(`${yyyyMmDd}T00:00:00Z`);

/** "2026-12-12" → "Sabtu, 12 Desember 2026" */
export const formatTanggalPanjang = (yyyyMmDd: string) => tanggalPanjang.format(dariTanggal(yyyyMmDd));
/** "2026-12-12" → "12 Des 2026" */
export const formatTanggal = (yyyyMmDd: string) => tanggalPendek.format(dariTanggal(yyyyMmDd));
/** ISO 8601 → "6 Des 2026, 07.02 WIB" (zona waktu perangkat) */
export const formatWaktu = (iso: string | null) => (iso ? waktu.format(new Date(iso)) : '–');

/** Tanggal hari ini menurut perangkat, YYYY-MM-DD. */
export function hariIni(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export type StatusAcara = 'akan-datang' | 'hari-ini' | 'lewat';

export function statusAcara(tanggal: string, sekarang = hariIni()): StatusAcara {
  if (tanggal > sekarang) return 'akan-datang';
  return tanggal === sekarang ? 'hari-ini' : 'lewat';
}

// Nama kelas ditulis utuh (bukan disusun), supaya tidak hilang bila build kelak memangkas CSS.
export const LENCANA_STATUS: Record<StatusAcara, { label: string; kelas: string }> = {
  'akan-datang': { label: 'Akan datang', kelas: 'bg-blue-lt' },
  'hari-ini': { label: 'Hari ini', kelas: 'bg-green-lt' },
  lewat: { label: 'Sudah lewat', kelas: 'bg-secondary-lt' },
};

export const LENCANA_KEHADIRAN: Record<Kehadiran, { label: string; kelas: string }> = {
  hadir: { label: 'Hadir', kelas: 'bg-green-lt' },
  ragu: { label: 'Masih ragu', kelas: 'bg-yellow-lt' },
  tidak: { label: 'Tidak hadir', kelas: 'bg-secondary-lt' },
};

/** 6281234567890 → "+62 812-3456-7890" (perkiraan pengelompokan, hanya untuk dibaca). */
export function formatTelepon(angka: string): string {
  if (!angka.startsWith('62')) return `+${angka}`;
  const sisa = angka.slice(2);
  const kelompok = [sisa.slice(0, 3), sisa.slice(3, 7), sisa.slice(7)].filter(Boolean);
  return `+62 ${kelompok.join('-')}`;
}

/** Ubah nama acara menjadi slug: "Laras & Bima" → "laras-bima". */
export function jadikanSlug(teks: string): string {
  return teks
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
    .replace(/-+$/, '');
}

export const POLA_SLUG = /^[a-z0-9]([a-z0-9-]{0,48}[a-z0-9])?$/;
