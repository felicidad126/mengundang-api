<script setup lang="ts">
// Ucapan satu acara. Ucapan yang tidak pantas disembunyikan dari undangan (bisa ditampilkan lagi).
import { IconEye, IconEyeOff, IconMessage } from '@tabler/icons-vue';
import { computed, onMounted, reactive, ref } from 'vue';
import { formatWaktu } from '../format';
import { pesanGalat } from '../layanan/api';
import { layananAdmin } from '../layanan/admin';
import type { Ucapan } from '../tipe';
import KotakGalat from './KotakGalat.vue';

const props = defineProps<{ slug: string }>();

const daftar = ref<Ucapan[]>([]);
const memuat = ref(true);
const galat = ref('');
/** id ucapan yang sedang diubah, dan galat per ucapan. */
const sedang = reactive(new Set<number>());
const galatUcapan = reactive(new Map<number, string>());

const tersembunyi = computed(() => daftar.value.filter((u) => !u.tampil).length);

async function muat() {
  memuat.value = true;
  galat.value = '';
  try {
    daftar.value = (await layananAdmin.daftarUcapan(props.slug)).ucapan;
  } catch (e) {
    galat.value = pesanGalat(e);
  } finally {
    memuat.value = false;
  }
}

async function aturTampil(u: Ucapan, tampil: boolean) {
  sedang.add(u.id);
  galatUcapan.delete(u.id);
  try {
    await layananAdmin.aturTampilUcapan(u.id, tampil);
    u.tampil = tampil;
  } catch (e) {
    galatUcapan.set(u.id, pesanGalat(e));
  } finally {
    sedang.delete(u.id);
  }
}

onMounted(muat);
</script>

<template>
  <div v-if="galat" class="card-body"><KotakGalat :pesan="galat" @ulangi="muat" /></div>

  <div v-else-if="memuat" class="card-body placeholder-glow" aria-busy="true" aria-label="Memuat ucapan">
    <div v-for="i in 3" :key="i" class="py-2">
      <span class="placeholder col-2" />
      <span class="placeholder col-9 d-block mt-2" />
    </div>
  </div>

  <div v-else-if="daftar.length === 0" class="empty">
    <div class="empty-icon"><IconMessage :size="48" stroke-width="1.5" /></div>
    <p class="empty-title">Belum ada ucapan</p>
    <p class="empty-subtitle text-secondary">Ucapan dari tamu muncul di sini dan di undangan.</p>
  </div>

  <template v-else>
    <div v-if="tersembunyi > 0" class="card-body border-bottom py-2 small text-secondary">
      {{ tersembunyi }} ucapan disembunyikan dari undangan.
    </div>
    <ul class="list-group list-group-flush">
      <li v-for="u in daftar" :key="u.id" class="list-group-item" :class="{ 'bg-secondary-lt': !u.tampil }">
        <div class="d-flex align-items-start gap-2">
          <div class="flex-fill">
            <div class="d-flex flex-wrap align-items-center gap-2">
              <span class="fw-medium teks-tamu">{{ u.nama }}</span>
              <span class="small text-secondary">{{ formatWaktu(u.dibuat) }}</span>
              <span v-if="!u.tampil" class="badge bg-secondary-lt">Disembunyikan</span>
            </div>
            <p class="mb-0 mt-1 teks-tamu" :class="{ 'text-secondary': !u.tampil }">{{ u.pesan }}</p>
            <div v-if="galatUcapan.get(u.id)" class="text-danger mt-1" role="alert">{{ galatUcapan.get(u.id) }}</div>
          </div>
          <!-- Tombol tetap di kanan atas; Sembunyikan dibuat tenang karena ada di setiap ucapan. Di HP hanya ikon
               (nama tombol tetap dibacakan lewat aria-label), supaya teks ucapan tidak terjepit. -->
          <button
            v-if="u.tampil"
            type="button"
            class="btn btn-sm btn-ghost-secondary flex-shrink-0"
            :disabled="sedang.has(u.id)"
            :aria-label="`Sembunyikan ucapan dari ${u.nama}`"
            @click="aturTampil(u, false)"
          >
            <IconEyeOff :size="16" class="me-sm-1" /><span class="d-none d-sm-inline">Sembunyikan</span>
          </button>
          <button
            v-else
            type="button"
            class="btn btn-sm flex-shrink-0"
            :disabled="sedang.has(u.id)"
            :aria-label="`Tampilkan lagi ucapan dari ${u.nama}`"
            @click="aturTampil(u, true)"
          >
            <IconEye :size="16" class="me-sm-1" /><span class="d-none d-sm-inline">Tampilkan</span>
          </button>
        </div>
      </li>
    </ul>
  </template>
</template>
