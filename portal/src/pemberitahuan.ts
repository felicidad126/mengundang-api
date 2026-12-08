// Pemberitahuan singkat setelah tindakan berhasil (mis. "RSVP dari Budi dihapus."), dibacakan
// pembaca layar lewat wilayah aria-live di komponen Pemberitahuan. Hilang sendiri setelah beberapa detik.
import { reactive } from 'vue';

export interface Pemberitahuan {
  id: number;
  pesan: string;
}

const LAMA_TAMPIL_MS = 6000;
let idTerakhir = 0;

export const daftarPemberitahuan = reactive<Pemberitahuan[]>([]);

export function tutupPemberitahuan(id: number) {
  const i = daftarPemberitahuan.findIndex((p) => p.id === id);
  if (i >= 0) daftarPemberitahuan.splice(i, 1);
}

export function beriTahu(pesan: string) {
  const id = ++idTerakhir;
  daftarPemberitahuan.push({ id, pesan });
  setTimeout(() => tutupPemberitahuan(id), LAMA_TAMPIL_MS);
}
