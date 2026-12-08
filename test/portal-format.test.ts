// Fungsi format portal admin (portal/src/format.ts): murni, tanpa browser dan tanpa database.
import { describe, expect, it } from 'vitest';
import { formatBatasRsvp } from '../portal/src/format.js';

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
