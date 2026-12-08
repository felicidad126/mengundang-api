// Bentuk data dari /api/admin (lihat src/rute/admin.ts di API).

export interface Admin {
  email: string;
  nama: string;
}

export interface Acara {
  slug: string;
  nama: string;
  /** YYYY-MM-DD */
  tanggal_acara: string;
  /** ISO 8601; RSVP ditutup setelah waktu ini. */
  batas_rsvp: string | null;
  /** Zona waktu acara (nama IANA, mis. Asia/Makassar); batas RSVP ditampilkan menurut zona ini. */
  zona: string;
  rsvp: number;
  /** Jumlah orang yang hadir (jumlah tamu per RSVP, dijumlahkan). */
  hadir_orang: number;
  tidak: number;
  ragu: number;
  ucapan: number;
}

export interface AcaraBaru {
  slug: string;
  nama: string;
  tanggal: string;
  batas_rsvp: string;
  zona: string;
}

export type Kehadiran = 'hadir' | 'tidak' | 'ragu';

export interface Rsvp {
  id: number;
  nama: string;
  kehadiran: Kehadiran;
  jumlah: number | null;
  /** Angka saja dengan kode negara, mis. 6281234567890. */
  telepon: string | null;
  pesan: string | null;
  dibuat: string;
  diperbarui: string;
}

export interface Ucapan {
  id: number;
  nama: string;
  pesan: string;
  tampil: boolean;
  dibuat: string;
}
