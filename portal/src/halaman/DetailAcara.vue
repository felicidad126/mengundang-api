<script setup lang="ts">
import { IconArrowLeft, IconCalendarOff, IconTrash } from '@tabler/icons-vue';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import KotakGalat from '../komponen/KotakGalat.vue';
import RekapAcara from '../komponen/RekapAcara.vue';
import TabRsvpUcapan from '../komponen/TabRsvpUcapan.vue';
import TombolSalin from '../komponen/TombolSalin.vue';
import { tanyaKonfirmasi } from '../komponen/konfirmasi';
import { formatBatasRsvp, formatTanggalPanjang, LENCANA_STATUS, statusAcara } from '../format';
import { GalatApi, pesanGalat } from '../layanan/api';
import { layananAdmin, tagAcara } from '../layanan/admin';
import { beriTahu } from '../pemberitahuan';
import type { Acara } from '../tipe';

const props = defineProps<{ slug: string }>();
const route = useRoute();
const router = useRouter();

const acara = ref<Acara | null>(null);
const memuat = ref(true);
const galat = ref('');
const tidakAda = ref(false);
const baruDibuat = ref(route.query.baru === '1');

const tag = computed(() => tagAcara(props.slug));
const rsvpDitutup = computed(() => !!acara.value?.batas_rsvp && new Date(acara.value.batas_rsvp) < new Date());
// Petunjuk pemasangan lengkap hanya perlu saat acara baru dibuat atau tag belum terpakai (belum ada
// RSVP maupun ucapan); setelah itu cukup tombol "Salin tag undangan" di kepala halaman.
const kartuTagLengkap = computed(() => baruDibuat.value || (acara.value?.rsvp === 0 && acara.value?.ucapan === 0));

async function muat() {
  galat.value = '';
  tidakAda.value = false;
  try {
    acara.value = (await layananAdmin.acara(props.slug)).acara;
  } catch (e) {
    if (e instanceof GalatApi && e.status === 404) tidakAda.value = true;
    else galat.value = pesanGalat(e);
  } finally {
    memuat.value = false;
  }
}

watch(
  () => props.slug,
  () => {
    memuat.value = true;
    acara.value = null;
    void muat();
  },
  { immediate: true },
);

function tutupPemberitahuan() {
  baruDibuat.value = false;
  void router.replace({ query: {}, hash: route.hash });
}

async function hapusAcara() {
  const a = acara.value;
  if (!a) return;
  const terhapus = await tanyaKonfirmasi({
    judul: 'Hapus acara?',
    pesan: `Acara ${a.nama} dihapus beserta ${a.rsvp} RSVP dan ${a.ucapan} ucapan. Undangan yang memakai tag acara ini tidak bisa lagi menerima RSVP. Tindakan ini tidak bisa dibatalkan.`,
    labelSetuju: 'Hapus acara',
    jenis: 'bahaya',
    ketikUlang: a.slug,
    kerjakan: async () => {
      await layananAdmin.hapusAcara(a.slug, a.slug);
    },
  });
  if (!terhapus) return;
  beriTahu(`Acara ${a.nama} dihapus.`);
  await router.replace({ name: 'daftar-acara' });
}
</script>

<template>
  <div class="page-header d-print-none">
    <div class="container-xl">
      <RouterLink :to="{ name: 'daftar-acara' }" class="d-inline-flex align-items-center mb-2 small link-secondary tautan-kembali">
        <IconArrowLeft :size="16" class="me-1" />Semua acara
      </RouterLink>
      <div v-if="acara" class="row g-3 align-items-center">
        <div class="col">
          <h1 class="page-title">{{ acara.nama }}</h1>
          <ul class="list-inline list-inline-dots keterangan-acara text-secondary mt-1 mb-0">
            <li class="list-inline-item">
              {{ formatTanggalPanjang(acara.tanggal_acara) }}
              <span class="badge ms-1" :class="LENCANA_STATUS[statusAcara(acara.tanggal_acara)].kelas">
                {{ LENCANA_STATUS[statusAcara(acara.tanggal_acara)].label }}
              </span>
            </li>
            <li class="list-inline-item">
              <template v-if="acara.batas_rsvp">
                {{ rsvpDitutup ? 'RSVP ditutup' : 'RSVP dibuka sampai' }} {{ formatBatasRsvp(acara.batas_rsvp, acara.zona, true) }}
              </template>
              <template v-else>Tanpa batas RSVP</template>
            </li>
            <li class="list-inline-item">Kode <span class="font-monospace">{{ acara.slug }}</span></li>
          </ul>
        </div>
        <div v-if="!kartuTagLengkap" class="col-12 col-sm-auto">
          <TombolSalin :teks="tag" label="Salin tag undangan" />
        </div>
      </div>
      <div v-else-if="memuat" class="placeholder-glow" aria-busy="true" aria-label="Memuat acara">
        <span class="placeholder col-4 placeholder-lg" />
      </div>
    </div>
  </div>

  <div class="page-body">
    <div class="container-xl">
      <KotakGalat v-if="galat" :pesan="galat" @ulangi="muat" />

      <div v-else-if="tidakAda" class="card">
        <div class="empty">
          <div class="empty-icon"><IconCalendarOff :size="48" stroke-width="1.5" /></div>
          <p class="empty-title">Acara tidak ditemukan</p>
          <p class="empty-subtitle text-secondary">Acara <code>{{ slug }}</code> tidak ada atau sudah dihapus.</p>
          <div class="empty-action">
            <RouterLink :to="{ name: 'daftar-acara' }" class="btn btn-primary">Kembali ke daftar acara</RouterLink>
          </div>
        </div>
      </div>

      <template v-else-if="acara">
        <div v-if="baruDibuat" class="alert alert-success alert-dismissible" role="status">
          <div>
            <h2 class="alert-heading h4">Acara dibuat</h2>
            Salin tag di bawah lalu pasang di <code>&lt;head&gt;</code> undangan klien.
          </div>
          <button type="button" class="btn-close" aria-label="Tutup pemberitahuan" @click="tutupPemberitahuan" />
        </div>

        <div class="row row-cards">
          <div v-if="kartuTagLengkap" class="col-12">
            <div class="card">
              <div class="card-header">
                <h2 class="card-title">Pasang di undangan</h2>
              </div>
              <div class="card-body">
                <p class="text-secondary">
                  Tempel tag ini di <code>&lt;head&gt;</code> undangan klien. Tanpa tag ini, RSVP dan ucapan hanya tersimpan
                  di HP tamu.
                </p>
                <div class="d-flex flex-wrap gap-2 align-items-stretch">
                  <code class="kode-tag flex-fill">{{ tag }}</code>
                  <TombolSalin :teks="tag" label="Salin tag" />
                </div>
              </div>
            </div>
          </div>

          <div class="col-12">
            <RekapAcara :acara="acara" />
          </div>

          <div class="col-12">
            <TabRsvpUcapan :acara="acara" @berubah="muat" />
          </div>

          <div class="col-12">
            <div class="card border-danger-subtle">
              <div class="card-body d-flex flex-wrap align-items-center gap-3">
                <div class="flex-fill">
                  <h2 class="card-title mb-1">Hapus acara</h2>
                  <p class="text-secondary mb-0">Menghapus acara ini beserta semua RSVP dan ucapannya.</p>
                </div>
                <button type="button" class="btn btn-outline-danger" @click="hapusAcara">
                  <IconTrash :size="18" class="me-1" />Hapus acara
                </button>
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
