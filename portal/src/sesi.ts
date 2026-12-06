// Admin yang sedang masuk. Dicek ke server sekali saat portal dibuka, lalu diperbarui saat masuk
// dan keluar. Sesi yang berakhir di tengah jalan dilaporkan oleh layanan/api.ts.
import { ref } from 'vue';
import { GalatApi } from './layanan/api';
import { layananAdmin } from './layanan/admin';
import type { Admin } from './tipe';

export const adminAktif = ref<Admin | null>(null);
let sudahDicek = false;

export async function pastikanSesi(): Promise<Admin | null> {
  if (sudahDicek) return adminAktif.value;
  try {
    adminAktif.value = (await layananAdmin.saya()).admin;
  } catch (e) {
    // Gagal terhubung juga dianggap belum masuk; halaman masuk menampilkan galatnya saat dicoba.
    if (!(e instanceof GalatApi)) throw e;
    adminAktif.value = null;
  }
  sudahDicek = true;
  return adminAktif.value;
}

export function catatMasuk(admin: Admin) {
  adminAktif.value = admin;
  sudahDicek = true;
}

export function catatKeluar() {
  adminAktif.value = null;
  sudahDicek = true;
}
