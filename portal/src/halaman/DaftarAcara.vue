<script setup lang="ts">
import { IconCalendarPlus, IconPlus } from '@tabler/icons-vue';
import { onMounted, ref } from 'vue';
import KotakGalat from '../komponen/KotakGalat.vue';
import { formatBatasRsvp, formatTanggal, LENCANA_STATUS, statusAcara } from '../format';
import { pesanGalat } from '../layanan/api';
import { layananAdmin } from '../layanan/admin';
import type { Acara } from '../tipe';

const daftar = ref<Acara[]>([]);
const memuat = ref(true);
const galat = ref('');

async function muat() {
  memuat.value = true;
  galat.value = '';
  try {
    daftar.value = (await layananAdmin.daftarAcara()).acara;
  } catch (e) {
    galat.value = pesanGalat(e);
  } finally {
    memuat.value = false;
  }
}

onMounted(muat);
</script>

<template>
  <div class="page-header d-print-none">
    <div class="container-xl">
      <div class="row g-2 align-items-center">
        <div class="col">
          <div class="page-pretitle">Portal admin</div>
          <h1 class="page-title">Acara</h1>
        </div>
        <div class="col-auto ms-auto">
          <RouterLink :to="{ name: 'acara-baru' }" class="btn btn-primary">
            <IconPlus :size="18" class="me-1" />Buat acara
          </RouterLink>
        </div>
      </div>
    </div>
  </div>

  <div class="page-body">
    <div class="container-xl">
      <KotakGalat v-if="galat" :pesan="galat" @ulangi="muat" />

      <div v-else class="card">
        <div v-if="memuat" class="card-body placeholder-glow" aria-busy="true" aria-label="Memuat daftar acara">
          <div v-for="i in 3" :key="i" class="d-flex gap-3 py-2">
            <span class="placeholder col-4" /><span class="placeholder col-2" /><span class="placeholder col-3" />
          </div>
        </div>

        <div v-else-if="daftar.length === 0" class="empty">
          <div class="empty-icon"><IconCalendarPlus :size="48" stroke-width="1.5" /></div>
          <p class="empty-title">Belum ada acara</p>
          <p class="empty-subtitle text-secondary">
            Buat acara untuk setiap undangan klien. Tag acaranya dipasang di undangan supaya RSVP dan ucapan tamu
            tersimpan di server.
          </p>
          <div class="empty-action">
            <RouterLink :to="{ name: 'acara-baru' }" class="btn btn-primary">
              <IconPlus :size="18" class="me-1" />Buat acara pertama
            </RouterLink>
          </div>
        </div>

        <div v-else class="table-responsive">
          <table class="table table-vcenter card-table">
            <thead>
              <tr>
                <th>Acara</th>
                <th>Tanggal</th>
                <th class="d-none d-lg-table-cell">Batas RSVP</th>
                <th class="text-end">Hadir</th>
                <th class="text-end d-none d-md-table-cell">Tidak</th>
                <th class="text-end d-none d-md-table-cell">Ragu</th>
                <th class="text-end d-none d-sm-table-cell">Ucapan</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="a in daftar" :key="a.slug">
                <td class="kolom-nama">
                  <RouterLink :to="{ name: 'acara', params: { slug: a.slug } }" class="fw-medium">{{ a.nama }}</RouterLink>
                  <div class="small text-secondary">{{ a.slug }}</div>
                </td>
                <td class="tanpa-lipat">
                  {{ formatTanggal(a.tanggal_acara) }}
                  <div>
                    <span class="badge" :class="LENCANA_STATUS[statusAcara(a.tanggal_acara)].kelas">
                      {{ LENCANA_STATUS[statusAcara(a.tanggal_acara)].label }}
                    </span>
                  </div>
                </td>
                <td class="d-none d-lg-table-cell text-secondary tanpa-lipat">{{ formatBatasRsvp(a.batas_rsvp, a.zona) }}</td>
                <td class="text-end">
                  <span class="fw-medium">{{ a.hadir_orang }}</span>
                  <span class="text-secondary small"> orang</span>
                </td>
                <td class="text-end d-none d-md-table-cell">{{ a.tidak }}</td>
                <td class="text-end d-none d-md-table-cell">{{ a.ragu }}</td>
                <td class="text-end d-none d-sm-table-cell">{{ a.ucapan }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>
