// Fungsi format portal admin (portal/src/format.ts): murni, tanpa browser dan tanpa database.
import { describe, expect, it } from 'vitest';
import { cocokRsvp, formatBatasRsvp, kelompokkanAcara, POLA_SLUG, saranSlug, saringRsvp } from '../portal/src/format.js';

describe('formatBatasRsvp', () => {
  // Batas disimpan sebagai akhir hari di zona acara: tengah malam berikutnya, dalam UTC.
  it.each([
    ['2026-12-12T17:00:00.000Z', 'Asia/Jakarta', '12 Des 2026, 24.00 WIB'],
    ['2026-12-11T16:00:00.000Z', 'Asia/Makassar', '11 Des 2026, 24.00 WITA'],
    ['2026-12-11T15:00:00.000Z', 'Asia/Jayapura', '11 Des 2026, 24.00 WIT'],
  ])('%s di %s → %s', (iso, zona, hasil) => {
    expect(formatBatasRsvp(iso, zona)).toBe(hasil);
  });

  it('menulis 24.00 di hari terakhir, juga di akhir bulan dan akhir tahun', () => {
    expect(formatBatasRsvp('2026-11-30T16:00:00.000Z', 'Asia/Makassar')).toBe('30 Nov 2026, 24.00 WITA');
    expect(formatBatasRsvp('2026-12-31T17:00:00.000Z', 'Asia/Jakarta')).toBe('31 Des 2026, 24.00 WIB');
  });

  it('tidak bergantung pada zona perangkat admin', () => {
    // Acara WITA dilihat dari perangkat WIB: dulu tampil "12 Des 2026, 00.00 WIB".
    expect(formatBatasRsvp('2026-12-11T16:00:00.000Z', 'Asia/Makassar')).not.toContain('WIB');
  });

  it('versi panjang memakai nama hari', () => {
    expect(formatBatasRsvp('2026-12-11T16:00:00.000Z', 'Asia/Makassar', true)).toBe('Jumat, 11 Des 2026, 24.00 WITA');
  });

  it('jam selain tengah malam ditulis apa adanya', () => {
    expect(formatBatasRsvp('2027-01-01T05:30:00.000Z', 'Asia/Jakarta')).toBe('1 Jan 2027, 12.30 WIB');
  });

  it('zona di luar Indonesia memakai singkatan dari Intl', () => {
    expect(formatBatasRsvp('2026-12-11T16:00:00.000Z', 'Asia/Singapore')).toBe('11 Des 2026, 24.00 GMT+8');
  });

  it('batas kosong menjadi tanda pisah', () => {
    expect(formatBatasRsvp(null, 'Asia/Jakarta')).toBe('–');
  });
});

describe('kelompokkanAcara', () => {
  const acara = (slug: string, tanggal_acara: string) => ({ slug, tanggal_acara });

  it('Hari ini, lalu Akan datang terdekat dulu, lalu Sudah lewat terbaru dulu', () => {
    const daftar = [
      acara('bulan-depan', '2027-01-10'),
      acara('kemarin', '2026-12-07'),
      acara('hari-ini', '2026-12-08'),
      acara('lusa', '2026-12-10'),
      acara('tahun-lalu', '2025-12-08'),
    ];
    expect(kelompokkanAcara(daftar, '2026-12-08').map((k) => [k.status, k.acara.map((a) => a.slug)])).toEqual([
      ['hari-ini', ['hari-ini']],
      ['akan-datang', ['lusa', 'bulan-depan']],
      ['lewat', ['kemarin', 'tahun-lalu']],
    ]);
  });

  it('kelompok kosong tidak ikut', () => {
    expect(kelompokkanAcara([acara('a', '2026-12-01')], '2026-12-08').map((k) => k.status)).toEqual(['lewat']);
    expect(kelompokkanAcara([], '2026-12-08')).toEqual([]);
  });
});

describe('cari RSVP', () => {
  const budi = { nama: 'Budi Santoso', telepon: '6281234567890', kehadiran: 'hadir' as const };
  const rt = { nama: 'Keluarga Pak RT 05', telepon: null, kehadiran: 'ragu' as const };
  const zoe = { nama: 'Zoë Rahmawati', telepon: '6587654321', kehadiran: 'tidak' as const };

  it.each([
    ['', true],
    ['   ', true],
    ['budi', true],
    ['SANTO', true],
    ['0812', true],
    ['+62 812-3456', true],
    ['7890', true],
    ['081299', false],
    ['81', false],
    ['siti', false],
  ])('Budi Santoso / 6281234567890 dengan "%s" → %s', (kata, hasil) => {
    expect(cocokRsvp(budi, kata)).toBe(hasil);
  });

  it('aksen diabaikan, dan angka di nama tetap cocok walau tanpa nomor', () => {
    expect(cocokRsvp(zoe, 'zoe')).toBe(true);
    expect(cocokRsvp(rt, '05')).toBe(true);
    expect(cocokRsvp(rt, '0812')).toBe(false);
  });

  it('pilihan kehadiran dan kata pencarian digabung, urutan tetap', () => {
    const daftar = [budi, rt, zoe];
    expect(saringRsvp(daftar, 'semua', '')).toEqual(daftar);
    expect(saringRsvp(daftar, 'semua', 'a')).toEqual([budi, rt, zoe]);
    expect(saringRsvp(daftar, 'ragu', 'a')).toEqual([rt]);
    expect(saringRsvp(daftar, 'hadir', 'zoe')).toEqual([]);
  });
});

describe('saranSlug', () => {
  it.each([
    ['laras-bima', [], 'laras-bima-2'],
    ['laras-bima', ['laras-bima-2', 'laras-bima-3'], 'laras-bima-4'],
    ['laras-bima-2', [], 'laras-bima-3'],
    ['laras-bima-2026', [], 'laras-bima-2026-2'],
    ['2026', [], '2026-2'],
  ])('%s (terpakai: %j) → %s', (slug, terpakai, hasil) => {
    expect(saranSlug(slug, new Set(terpakai))).toBe(hasil);
  });

  it('tetap paling banyak 50 karakter dan tetap kode acara yang sah', () => {
    const panjang = `${'a'.repeat(46)}-bcd`;
    expect(saranSlug(panjang, new Set())).toBe(`${'a'.repeat(46)}-b-2`);
    // Potongan yang berakhir tanda minus dirapikan dulu: 47 huruf a, lalu -2.
    expect(saranSlug(`${'a'.repeat(47)}-bc`, new Set())).toBe(`${'a'.repeat(47)}-2`);
    expect(saranSlug(`${'a'.repeat(47)}-b`, new Set())).toMatch(POLA_SLUG);
  });
});
