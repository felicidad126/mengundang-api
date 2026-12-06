import { createRouter, createWebHistory, type RouteLocationRaw } from 'vue-router';
import AcaraBaru from './halaman/AcaraBaru.vue';
import DaftarAcara from './halaman/DaftarAcara.vue';
import DetailAcara from './halaman/DetailAcara.vue';
import GantiSandi from './halaman/GantiSandi.vue';
import MasukHalaman from './halaman/MasukHalaman.vue';
import TidakDitemukan from './halaman/TidakDitemukan.vue';
import { aturSaatSesiBerakhir } from './layanan/api';
import { catatKeluar, pastikanSesi } from './sesi';

declare module 'vue-router' {
  interface RouteMeta {
    /** Bisa dibuka tanpa masuk. */
    publik?: boolean;
    judul?: string;
  }
}

export const router = createRouter({
  history: createWebHistory('/admin/'),
  routes: [
    { path: '/masuk', name: 'masuk', component: MasukHalaman, meta: { publik: true, judul: 'Masuk' } },
    { path: '/', name: 'daftar-acara', component: DaftarAcara, meta: { judul: 'Acara' } },
    { path: '/acara/baru', name: 'acara-baru', component: AcaraBaru, meta: { judul: 'Buat acara' } },
    { path: '/acara/:slug', name: 'acara', component: DetailAcara, props: true, meta: { judul: 'Acara' } },
    { path: '/akun/sandi', name: 'ganti-sandi', component: GantiSandi, meta: { judul: 'Ganti kata sandi' } },
    { path: '/:jalur(.*)*', name: 'tidak-ditemukan', component: TidakDitemukan, meta: { judul: 'Tidak ditemukan' } },
  ],
});

/** Hanya alamat di dalam portal yang boleh menjadi tujuan setelah masuk. */
export function tujuanAman(kembali: unknown): RouteLocationRaw {
  return typeof kembali === 'string' && kembali.startsWith('/') && !kembali.startsWith('//') ? kembali : { name: 'daftar-acara' };
}

const keHalamanMasuk = (dari: string): RouteLocationRaw => ({ name: 'masuk', query: dari === '/' ? {} : { kembali: dari } });

router.beforeEach(async (ke) => {
  const admin = await pastikanSesi();
  if (ke.meta.publik) return admin && ke.name === 'masuk' ? tujuanAman(ke.query.kembali) : true;
  if (!admin) return keHalamanMasuk(ke.fullPath);
  return true;
});

router.afterEach((ke) => {
  document.title = `${ke.meta.judul ?? 'Portal admin'} · Mengundang by Helonoia`;
});

aturSaatSesiBerakhir(() => {
  catatKeluar();
  const sekarang = router.currentRoute.value;
  if (!sekarang.meta.publik) void router.replace(keHalamanMasuk(sekarang.fullPath));
});
