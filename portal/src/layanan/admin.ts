// Satu fungsi per endpoint /api/admin, bertipe.
import type { Acara, AcaraBaru, Admin, Rsvp, Ucapan } from '../tipe';
import { AWALAN_API, minta } from './api';

const s = encodeURIComponent;

export const layananAdmin = {
  masuk: (email: string, sandi: string) => minta<{ admin: Admin }>('POST', '/masuk', { email, sandi }),
  keluar: () => minta<void>('POST', '/keluar'),
  saya: () => minta<{ admin: Admin }>('GET', '/saya'),
  gantiSandi: (sandiLama: string, sandiBaru: string) =>
    minta<void>('PUT', '/sandi', { sandi_lama: sandiLama, sandi_baru: sandiBaru }),

  daftarAcara: () => minta<{ acara: Acara[] }>('GET', '/acara'),
  buatAcara: (isi: AcaraBaru) => minta<{ acara: Acara; tag: string }>('POST', '/acara', isi),
  acara: (slug: string) => minta<{ acara: Acara }>('GET', `/acara/${s(slug)}`),
  hapusAcara: (slug: string, konfirmasi: string) =>
    minta<{ rsvp: number; ucapan: number }>('DELETE', `/acara/${s(slug)}`, { konfirmasi }),

  daftarRsvp: (slug: string) => minta<{ rsvp: Rsvp[] }>('GET', `/acara/${s(slug)}/rsvp`),
  /** Alamat unduhan CSV; dibuka sebagai tautan biasa (cookie sesi ikut terkirim). */
  alamatCsvRsvp: (slug: string, zona: string) => `${AWALAN_API}/acara/${s(slug)}/rsvp.csv?zona=${s(zona)}`,
  hapusRsvp: (id: number) => minta<void>('DELETE', `/rsvp/${id}`),

  daftarUcapan: (slug: string) => minta<{ ucapan: Ucapan[] }>('GET', `/acara/${s(slug)}/ucapan`),
  aturTampilUcapan: (id: number, tampil: boolean) => minta<void>('PATCH', `/ucapan/${id}`, { tampil }),
};

/** Tag yang dipasang di <head> undangan klien (sama dengan yang dicetak perintah acara:buat). */
export const tagAcara = (slug: string) => `<meta name="acara" content="${slug}">`;
