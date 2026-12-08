<script setup lang="ts">
// Konfirmasi sebelum tindakan. jenis 'bahaya' untuk tindakan yang menghapus data (tombol merah).
// Bila `ketikUlang` diisi, tombol baru aktif setelah teks itu diketik persis.
// `kerjakan` dijalankan di dalam modal: selama berjalan tombol menunggu, galatnya tampil di
// modal, dan modal baru tertutup setelah berhasil.
import { IconAlertCircle, IconAlertTriangle } from '@tabler/icons-vue';
import { computed, ref, useId } from 'vue';
import { pesanGalat } from '../layanan/api';
import KotakModal from './KotakModal.vue';

const props = defineProps<{
  judul: string;
  pesan: string;
  labelSetuju: string;
  jenis: 'bahaya' | 'info';
  ketikUlang?: string;
  kerjakan: () => Promise<void>;
}>();
const emit = defineEmits<{ setuju: [] }>();

const ketikan = ref('');
const sedang = ref(false);
const galat = ref('');
const idKetik = useId();

const bolehSetuju = computed(() => !props.ketikUlang || ketikan.value === props.ketikUlang);
// Opsi focus-trap milik vue-final-modal: tanpa kolom ketik, fokus awal tetap bawaannya.
const jebakFokus = props.ketikUlang ? { initialFocus: () => document.getElementById(idKetik) ?? undefined } : undefined;

async function setuju(tutup: () => void) {
  if (!bolehSetuju.value || sedang.value) return;
  sedang.value = true;
  galat.value = '';
  try {
    await props.kerjakan();
    emit('setuju');
    tutup();
  } catch (e) {
    galat.value = pesanGalat(e);
  } finally {
    sedang.value = false;
  }
}
</script>

<template>
  <KotakModal :judul="judul" ukuran="sm" :focus-trap="jebakFokus">
    <template #default="{ tutup }">
      <form @submit.prevent="setuju(tutup)">
        <div class="modal-body">
          <div class="d-flex gap-3">
            <IconAlertTriangle v-if="jenis === 'bahaya'" :size="28" class="text-danger flex-shrink-0" aria-hidden="true" />
            <IconAlertCircle v-else :size="28" class="text-info flex-shrink-0" aria-hidden="true" />
            <p class="mb-0">{{ pesan }}</p>
          </div>
          <div v-if="ketikUlang" class="mt-3">
            <label :for="idKetik" class="form-label">
              Ketik <code>{{ ketikUlang }}</code> untuk melanjutkan
            </label>
            <input
              :id="idKetik"
              v-model="ketikan"
              type="text"
              class="form-control"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
            />
          </div>
          <div v-if="galat" class="alert alert-danger mt-3 mb-0" role="alert">{{ galat }}</div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-link link-secondary me-auto" @click="tutup">Batal</button>
          <button
            type="submit"
            class="btn"
            :class="jenis === 'bahaya' ? 'btn-danger' : 'btn-primary'"
            :disabled="!bolehSetuju || sedang"
          >
            <span v-if="sedang" class="spinner-border spinner-border-sm me-2" aria-hidden="true" />
            {{ labelSetuju }}
          </button>
        </div>
      </form>
    </template>
  </KotakModal>
</template>
