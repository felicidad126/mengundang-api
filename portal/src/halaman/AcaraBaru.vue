<script setup lang="ts">
import { IconArrowLeft } from '@tabler/icons-vue';
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { jadikanSlug, POLA_SLUG, saranSlug } from '../format';
import { GalatApi, pesanGalat } from '../layanan/api';
import { layananAdmin } from '../layanan/admin';

const router = useRouter();

const ZONA = [
  { nilai: 'Asia/Jakarta', label: 'WIB (Jawa, Sumatra, Kalimantan Barat & Tengah)' },
  { nilai: 'Asia/Makassar', label: 'WITA (Bali, Nusa Tenggara, Sulawesi, Kalimantan Timur & Selatan)' },
  { nilai: 'Asia/Jayapura', label: 'WIT (Maluku, Papua)' },
] as const;

const isian = reactive({ nama: '', slug: '', tanggal: '', batas_rsvp: '', zona: 'Asia/Jakarta' });
// Slug mengikuti nama sampai admin mengubahnya sendiri.
const slugDiubah = ref(false);
watch(
  () => isian.nama,
  (nama) => {
    if (!slugDiubah.value) isian.slug = jadikanSlug(nama);
  },
);

// Kode acara ganda baru diketahui server; galatnya tampil di kolom kode, dengan saran pengganti.
const galatSlugServer = ref('');
const saran = ref('');
watch(
  () => isian.slug,
  () => {
    galatSlugServer.value = '';
    saran.value = '';
  },
);

// Galat per kolom tampil setelah kolom ditinggalkan atau setelah mencoba menyimpan.
const disentuh = reactive({ nama: false, slug: false, tanggal: false, batas_rsvp: false });
const galatKolom = computed(() => ({
  nama: !isian.nama.trim() ? 'Isi nama acara.' : '',
  slug: !isian.slug
    ? 'Isi kode acara.'
    : !POLA_SLUG.test(isian.slug)
      ? 'Hanya huruf kecil, angka, dan tanda minus, tidak diawali atau diakhiri tanda minus.'
      : galatSlugServer.value,
  tanggal: !isian.tanggal ? 'Pilih tanggal acara.' : '',
  batas_rsvp:
    isian.batas_rsvp && isian.tanggal && isian.batas_rsvp > isian.tanggal
      ? 'Batas RSVP tidak boleh setelah tanggal acara.'
      : '',
}));
const tampilkan = (kolom: keyof typeof disentuh) => (disentuh[kolom] ? galatKolom.value[kolom] : '');

const sedang = ref(false);
const galat = ref('');

async function simpan() {
  for (const k of Object.keys(disentuh) as (keyof typeof disentuh)[]) disentuh[k] = true;
  if (Object.values(galatKolom.value).some(Boolean) || sedang.value) return;
  sedang.value = true;
  galat.value = '';
  try {
    const { acara } = await layananAdmin.buatAcara({ ...isian, nama: isian.nama.trim() });
    await router.push({ name: 'acara', params: { slug: acara.slug }, query: { baru: '1' } });
  } catch (e) {
    if (e instanceof GalatApi && e.kolom === 'slug') await tandaiSlug(e.message);
    else galat.value = pesanGalat(e);
  } finally {
    sedang.value = false;
  }
}

async function tandaiSlug(pesan: string) {
  const slug = isian.slug;
  let terpakai = new Set([slug]);
  try {
    terpakai = new Set([slug, ...(await layananAdmin.daftarAcara()).acara.map((a) => a.slug)]);
  } catch {
    // Tanpa daftar acara, saran tetap diberikan; bila ternyata terpakai juga, server menolaknya lagi.
  }
  if (isian.slug !== slug) return;
  galatSlugServer.value = pesan;
  saran.value = saranSlug(slug, terpakai);
  await nextTick();
  document.getElementById('slug')?.focus();
}

function pakaiSaran() {
  isian.slug = saran.value;
  slugDiubah.value = true;
  document.getElementById('slug')?.focus();
}
</script>

<template>
  <div class="page-header d-print-none">
    <div class="container-xl">
      <RouterLink :to="{ name: 'daftar-acara' }" class="d-inline-flex align-items-center mb-2 small link-secondary tautan-kembali">
        <IconArrowLeft :size="16" class="me-1" />Semua acara
      </RouterLink>
      <h1 class="page-title">Buat acara</h1>
    </div>
  </div>

  <div class="page-body">
    <div class="container-xl">
      <form class="card kartu-formulir" novalidate @submit.prevent="simpan">
        <div class="card-body">
          <div class="mb-3">
            <label for="nama" class="form-label required">Nama acara</label>
            <input
              id="nama"
              v-model="isian.nama"
              type="text"
              class="form-control"
              :class="{ 'is-invalid': tampilkan('nama') }"
              maxlength="120"
              autocomplete="off"
              aria-describedby="nama-bantuan nama-galat"
              @blur="disentuh.nama = true"
            />
            <div id="nama-galat" class="invalid-feedback">{{ tampilkan('nama') }}</div>
            <div id="nama-bantuan" class="form-text">Biasanya nama kedua mempelai, mis. Laras &amp; Bima.</div>
          </div>

          <div class="mb-3">
            <label for="slug" class="form-label required">Kode acara</label>
            <input
              id="slug"
              v-model="isian.slug"
              type="text"
              class="form-control font-monospace"
              :class="{ 'is-invalid': tampilkan('slug') }"
              maxlength="50"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              aria-describedby="slug-bantuan slug-galat"
              @input="slugDiubah = true"
              @blur="disentuh.slug = true"
            />
            <div id="slug-galat" class="invalid-feedback">{{ tampilkan('slug') }}</div>
            <button v-if="saran" type="button" class="btn btn-sm mt-2" @click="pakaiSaran">
              Pakai <span class="font-monospace ms-1">{{ saran }}</span>
            </button>
            <div id="slug-bantuan" class="form-text">
              Dipakai di tag undangan, mis. laras-bima, dan tidak bisa diubah setelah acara dibuat.
            </div>
          </div>

          <div class="row">
            <div class="col-sm-6 mb-3">
              <label for="tanggal" class="form-label required">Tanggal acara</label>
              <input
                id="tanggal"
                v-model="isian.tanggal"
                type="date"
                class="form-control"
                :class="{ 'is-invalid': tampilkan('tanggal') }"
                aria-describedby="tanggal-galat"
                @blur="disentuh.tanggal = true"
              />
              <div id="tanggal-galat" class="invalid-feedback">{{ tampilkan('tanggal') }}</div>
            </div>
            <div class="col-sm-6 mb-3">
              <label for="batas" class="form-label">Batas RSVP</label>
              <input
                id="batas"
                v-model="isian.batas_rsvp"
                type="date"
                class="form-control"
                :class="{ 'is-invalid': tampilkan('batas_rsvp') }"
                :max="isian.tanggal || undefined"
                aria-describedby="batas-bantuan batas-galat"
                @blur="disentuh.batas_rsvp = true"
              />
              <div id="batas-galat" class="invalid-feedback">{{ tampilkan('batas_rsvp') }}</div>
              <div id="batas-bantuan" class="form-text">Kosongkan untuk menutup RSVP di akhir hari acara.</div>
            </div>
          </div>

          <div>
            <label for="zona" class="form-label">Zona waktu acara</label>
            <select id="zona" v-model="isian.zona" class="form-select" aria-describedby="zona-bantuan">
              <option v-for="z in ZONA" :key="z.nilai" :value="z.nilai">{{ z.label }}</option>
            </select>
            <div id="zona-bantuan" class="form-text">RSVP ditutup pukul 24.00 menurut zona ini.</div>
          </div>

          <div v-if="galat" class="alert alert-danger mt-3 mb-0" role="alert">{{ galat }}</div>
        </div>
        <div class="card-footer d-flex gap-2 justify-content-end">
          <RouterLink :to="{ name: 'daftar-acara' }" class="btn btn-link link-secondary">Batal</RouterLink>
          <button type="submit" class="btn btn-primary" :disabled="sedang">
            <span v-if="sedang" class="spinner-border spinner-border-sm me-2" aria-hidden="true" />
            Buat acara
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
