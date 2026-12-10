// Format tanggal, waktu, dan label untuk tampilan. Semua dalam bahasa Indonesia.
// Berakhiran .js karena berkas ini juga diimpor uji Node (test/portal-format.test.ts).
import type { Kehadiran, Rsvp } from './tipe.js';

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

// Singkatan resmi zona Indonesia; zona lain memakai singkatan dari Intl (mis. "GMT+8").
const SINGKATAN_ZONA: Record<string, string> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Pontianak': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT',
};
const formatPerZona = new Map<string, Intl.DateTimeFormat>();
function formatDi(zona: string, jenis: 'jam' | 'pendek' | 'panjang' | 'singkatan'): Intl.DateTimeFormat {
  const kunci = `${jenis}|${zona}`;
  let f = formatPerZona.get(kunci);
  if (!f) {
    const tanggal = { day: 'numeric', month: 'short', year: 'numeric' } as const;
    const opsi: Record<typeof jenis, Intl.DateTimeFormatOptions> = {
      jam: { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
      pendek: tanggal,
      panjang: { weekday: 'long', ...tanggal },
      singkatan: { timeZoneName: 'short' },
    };
    f = new Intl.DateTimeFormat('id-ID', { ...opsi[jenis], timeZone: zona });
    formatPerZona.set(kunci, f);
  }
  return f;
}

/**
 * Batas RSVP menurut zona acara, bukan zona perangkat admin:
 * ("2026-12-11T16:00:00Z", "Asia/Makassar") → "11 Des 2026, 24.00 WITA";
 * versi panjang → "Jumat, 11 Des 2026, 24.00 WITA".
 * Batas tepat tengah malam ditulis 24.00 di hari sebelumnya, sama seperti saat acara dibuat.
 */
export function formatBatasRsvp(iso: string | null, zona: string, panjang = false): string {
  if (!iso) return '–';
  const t = new Date(iso);
  let bagian: Intl.DateTimeFormatPart[];
  try {
    bagian = formatDi(zona, 'jam').formatToParts(t);
  } catch {
    // Zona yang tidak dikenal browser ini: tampilkan menurut zona perangkat saja.
    return formatWaktu(iso);
  }
  const nilai = (jenis: Intl.DateTimeFormatPartTypes) => bagian.find((b) => b.type === jenis)?.value ?? '00';
  const tengahMalam = nilai('hour') === '00' && nilai('minute') === '00';
  const hari = tengahMalam ? new Date(t.getTime() - 1) : t;
  const tanggal = formatDi(zona, panjang ? 'panjang' : 'pendek').format(hari);
  const jam = tengahMalam ? '24.00' : `${nilai('hour')}.${nilai('minute')}`;
  const singkatan =
    SINGKATAN_ZONA[zona] ??
    formatDi(zona, 'singkatan')
      .formatToParts(t)
      .find((b) => b.type === 'timeZoneName')?.value ??
    zona;
  return `${tanggal}, ${jam} ${singkatan}`;
}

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

export interface KelompokAcara<T> {
  status: StatusAcara;
  acara: T[];
}

/**
 * Acara dikelompokkan untuk daftar: Hari ini, lalu Akan datang (terdekat dulu), lalu Sudah lewat
 * (terbaru dulu). Kelompok kosong tidak ikut.
 */
export function kelompokkanAcara<T extends { tanggal_acara: string }>(daftar: T[], sekarang = hariIni()): KelompokAcara<T>[] {
  const urutan: Record<StatusAcara, (a: T, b: T) => number> = {
    'hari-ini': () => 0,
    'akan-datang': (a, b) => a.tanggal_acara.localeCompare(b.tanggal_acara),
    lewat: (a, b) => b.tanggal_acara.localeCompare(a.tanggal_acara),
  };
  return (['hari-ini', 'akan-datang', 'lewat'] as const)
    .map((status) => ({
      status,
      acara: daftar.filter((a) => statusAcara(a.tanggal_acara, sekarang) === status).sort(urutan[status]),
    }))
    .filter((k) => k.acara.length > 0);
}

const tanpaAksen = (teks: string) =>
  teks
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/**
 * Cocokkan satu RSVP dengan kata pencarian: bagian dari nama (huruf besar/kecil dan aksen
 * diabaikan), atau bagian dari nomor WhatsApp (angkanya saja, minimal 3; awalan 0 dibaca 62).
 * Kata kosong cocok dengan semua.
 */
export function cocokRsvp(r: Pick<Rsvp, 'nama' | 'telepon'>, kata: string): boolean {
  const dicari = tanpaAksen(kata.trim());
  if (!dicari) return true;
  if (tanpaAksen(r.nama).includes(dicari)) return true;
  const angka = kata.replace(/\D/g, '');
  if (angka.length < 3 || !r.telepon) return false;
  return r.telepon.includes(angka.startsWith('0') ? `62${angka.slice(1)}` : angka);
}

/** RSVP yang tampil: sesuai pilihan kehadiran dan kata pencarian, urutan tetap. */
export function saringRsvp<T extends Pick<Rsvp, 'nama' | 'telepon' | 'kehadiran'>>(
  daftar: T[],
  kehadiran: Kehadiran | 'semua',
  kata: string,
): T[] {
  return daftar.filter((r) => (kehadiran === 'semua' || r.kehadiran === kehadiran) && cocokRsvp(r, kata));
}

// Nama kelas ditulis utuh (bukan disusun), supaya tidak hilang bila build kelak memangkas CSS.
export const LENCANA_STATUS: Record<StatusAcara, { label: string; kelas: string }> = {
  'akan-datang': { label: 'Akan datang', kelas: 'bg-blue-lt' },
  'hari-ini': { label: 'Hari ini', kelas: 'bg-green-lt' },
  lewat: { label: 'Sudah lewat', kelas: 'bg-secondary-lt' },
};

/** Urutan kehadiran di semua tempat: rekap, saringan, dan daftar acara. */
export const URUTAN_KEHADIRAN = ['hadir', 'ragu', 'tidak'] as const satisfies readonly Kehadiran[];

/** Lencana di tabel, serta warna legenda dan batang rekap; satu warna per kehadiran. */
export const LENCANA_KEHADIRAN: Record<Kehadiran, { label: string; kelas: string; legenda: string; batang: string }> = {
  hadir: { label: 'Hadir', kelas: 'bg-green-lt', legenda: 'legend-green', batang: 'bg-green' },
  ragu: { label: 'Masih ragu', kelas: 'bg-yellow-lt', legenda: 'legend-yellow', batang: 'bg-yellow' },
  tidak: { label: 'Tidak hadir', kelas: 'bg-secondary-lt', legenda: 'legend-secondary', batang: 'bg-secondary' },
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

/**
 * Kode acara pengganti yang belum dipakai: laras-bima → laras-bima-2, laras-bima-2 → laras-bima-3.
 * Hanya angka 1–2 digit di ujung yang dianggap nomor urut, jadi laras-bima-2026 → laras-bima-2026-2.
 * Hasilnya tetap paling banyak 50 karakter.
 */
export function saranSlug(slug: string, terpakai: ReadonlySet<string>): string {
  const urut = /^(.+)-(\d{1,2})$/.exec(slug);
  const dasar = urut?.[1] ?? slug;
  for (let n = urut ? Number(urut[2]) + 1 : 2; ; n++) {
    const akhiran = `-${n}`;
    const calon = `${dasar.slice(0, 50 - akhiran.length).replace(/-+$/, '')}${akhiran}`;
    if (calon !== slug && !terpakai.has(calon)) return calon;
  }
}
