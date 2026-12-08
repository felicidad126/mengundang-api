<script setup lang="ts">
import { IconArrowLeft, IconCalendarOff, IconTrash } from '@tabler/icons-vue';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import DaftarUcapan from '../komponen/DaftarUcapan.vue';
import KotakGalat from '../komponen/KotakGalat.vue';
import TabelRsvp from '../komponen/TabelRsvp.vue';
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
type Tab = 'rsvp' | 'ucapan';
// Tab yang dipilih tersimpan di alamat (#ucapan), jadi tetap terbuka setelah halaman dimuat ulang.
const tab = ref<Tab>(route.hash === '#ucapan' ? 'ucapan' : 'rsvp');
const baruDibuat = ref(route.query.baru === '1');

const tag = computed(() => tagAcara(props.slug));
const rsvpDitutup = computed(() => !!acara.value?.batas_rsvp && new Date(acara.value.batas_rsvp) < new Date());
// Petunjuk pemasangan lengkap hanya perlu saat acara baru dibuat atau tag belum terpakai (belum ada
// RSVP maupun ucapan); setelah itu cukup satu baris, supaya daftar RSVP naik ke layar pertama.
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

function pilihTab(t: Tab) {
  tab.value = t;
  void router.replace({ query: route.query, hash: t === 'ucapan' ? '#ucapan' : '' });
}

// Pola tab WAI-ARIA: panah kiri/kanan berpindah (melingkar), Home dan End ke ujung.
function tombolTab(e: KeyboardEvent) {
  const tujuan: Record<string, Tab> = {
    ArrowRight: tab.value === 'rsvp' ? 'ucapan' : 'rsvp',
    ArrowLeft: tab.value === 'rsvp' ? 'ucapan' : 'rsvp',
    Home: 'rsvp',
    End: 'ucapan',
  };
  const t = tujuan[e.key];
  if (!t) return;
  e.preventDefault();
  pilihTab(t);
  document.getElementById(`tab-${t}`)?.focus();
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
      <template v-if="acara">
        <div class="page-pretitle">Acara · {{ acara.slug }}</div>
        <h1 class="page-title">{{ acara.nama }}</h1>
        <div class="text-secondary mt-1 d-flex flex-wrap align-items-center gap-2">
          {{ formatTanggalPanjang(acara.tanggal_acara) }}
          <span class="badge" :class="LENCANA_STATUS[statusAcara(acara.tanggal_acara)].kelas">
            {{ LENCANA_STATUS[statusAcara(acara.tanggal_acara)].label }}
          </span>
        </div>
        <div class="text-secondary mt-1">
          <template v-if="acara.batas_rsvp">
            {{ rsvpDitutup ? 'RSVP ditutup' : 'RSVP dibuka sampai' }} {{ formatBatasRsvp(acara.batas_rsvp, acara.zona, true) }}
          </template>
          <template v-else>Tanpa batas RSVP</template>
        </div>
      </template>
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
          <div class="col-6 col-lg">
            <div class="card card-sm h-100">
              <div class="card-body">
                <div class="subheader">Tamu hadir</div>
                <div class="h1 mb-0 d-flex align-items-baseline gap-1">
                  {{ acara.hadir_orang }} <span class="fs-4 fw-normal text-secondary">orang</span>
                </div>
              </div>
            </div>
          </div>
          <div class="col-6 col-lg">
            <div class="card card-sm h-100">
              <div class="card-body">
                <div class="subheader">Jawaban RSVP</div>
                <div class="h1 mb-0">{{ acara.rsvp }}</div>
              </div>
            </div>
          </div>
          <div class="col-6 col-lg">
            <div class="card card-sm h-100">
              <div class="card-body">
                <div class="subheader">Tidak hadir</div>
                <div class="h1 mb-0 d-flex align-items-baseline gap-1">
                  {{ acara.tidak }} <span class="fs-4 fw-normal text-secondary">jawaban</span>
                </div>
              </div>
            </div>
          </div>
          <div class="col-6 col-lg">
            <div class="card card-sm h-100">
              <div class="card-body">
                <div class="subheader">Masih ragu</div>
                <div class="h1 mb-0 d-flex align-items-baseline gap-1">
                  {{ acara.ragu }} <span class="fs-4 fw-normal text-secondary">jawaban</span>
                </div>
              </div>
            </div>
          </div>
          <div class="col-12 col-lg">
            <div class="card card-sm h-100">
              <div class="card-body">
                <div class="subheader">Ucapan</div>
                <div class="h1 mb-0">{{ acara.ucapan }}</div>
              </div>
            </div>
          </div>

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
          <div v-else class="col-12">
            <div class="card">
              <div class="card-body py-2 d-flex align-items-center gap-3">
                <h2 class="card-title mb-0 tanpa-lipat">Tag undangan</h2>
                <code class="kode-tag-singkat text-truncate flex-fill">{{ tag }}</code>
                <TombolSalin :teks="tag" label="Salin tag" class="flex-shrink-0" />
              </div>
            </div>
          </div>

          <div class="col-12">
            <div class="card">
              <div class="card-header">
                <ul class="nav nav-tabs card-header-tabs" role="tablist">
                  <li class="nav-item" role="presentation">
                    <button
                      id="tab-rsvp"
                      type="button"
                      class="nav-link"
                      :class="{ active: tab === 'rsvp' }"
                      role="tab"
                      :aria-selected="tab === 'rsvp'"
                      :tabindex="tab === 'rsvp' ? 0 : -1"
                      aria-controls="panel-rsvp"
                      @click="pilihTab('rsvp')"
                      @keydown="tombolTab"
                    >
                      RSVP <span class="badge bg-secondary-lt ms-2">{{ acara.rsvp }}</span>
                    </button>
                  </li>
                  <li class="nav-item" role="presentation">
                    <button
                      id="tab-ucapan"
                      type="button"
                      class="nav-link"
                      :class="{ active: tab === 'ucapan' }"
                      role="tab"
                      :aria-selected="tab === 'ucapan'"
                      :tabindex="tab === 'ucapan' ? 0 : -1"
                      aria-controls="panel-ucapan"
                      @click="pilihTab('ucapan')"
                      @keydown="tombolTab"
                    >
                      Ucapan <span class="badge bg-secondary-lt ms-2">{{ acara.ucapan }}</span>
                    </button>
                  </li>
                </ul>
              </div>
              <div v-if="tab === 'rsvp'" id="panel-rsvp" role="tabpanel" aria-labelledby="tab-rsvp">
                <TabelRsvp :slug="acara.slug" :zona="acara.zona" @berubah="muat" />
              </div>
              <div v-else id="panel-ucapan" role="tabpanel" aria-labelledby="tab-ucapan">
                <DaftarUcapan :slug="acara.slug" />
              </div>
            </div>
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
