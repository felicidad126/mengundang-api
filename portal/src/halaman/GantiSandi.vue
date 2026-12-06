<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { pesanGalat } from '../layanan/api';
import { layananAdmin } from '../layanan/admin';

const SANDI_MIN = 12;

const isian = reactive({ lama: '', baru: '', ulangi: '' });
const disentuh = reactive({ lama: false, baru: false, ulangi: false });
const galatKolom = computed(() => ({
  lama: !isian.lama ? 'Isi kata sandi yang sekarang.' : '',
  baru: [...isian.baru].length < SANDI_MIN ? `Minimal ${SANDI_MIN} karakter.` : '',
  ulangi: isian.ulangi !== isian.baru ? 'Belum sama dengan kata sandi baru.' : '',
}));
const tampilkan = (k: keyof typeof disentuh) => (disentuh[k] ? galatKolom.value[k] : '');

const sedang = ref(false);
const galat = ref('');
const berhasil = ref(false);

async function simpan() {
  disentuh.lama = disentuh.baru = disentuh.ulangi = true;
  if (Object.values(galatKolom.value).some(Boolean) || sedang.value) return;
  sedang.value = true;
  galat.value = '';
  berhasil.value = false;
  try {
    await layananAdmin.gantiSandi(isian.lama, isian.baru);
    berhasil.value = true;
    isian.lama = isian.baru = isian.ulangi = '';
    disentuh.lama = disentuh.baru = disentuh.ulangi = false;
  } catch (e) {
    galat.value = pesanGalat(e);
  } finally {
    sedang.value = false;
  }
}
</script>

<template>
  <div class="page-header d-print-none">
    <div class="container-xl">
      <div class="page-pretitle">Akun</div>
      <h1 class="page-title">Ganti kata sandi</h1>
    </div>
  </div>

  <div class="page-body">
    <div class="container-xl">
      <form class="card kartu-formulir" novalidate @submit.prevent="simpan">
        <div class="card-body">
          <div v-if="berhasil" class="alert alert-success" role="status">
            Kata sandi diganti. Sesi di perangkat lain sudah diakhiri.
          </div>
          <div class="mb-3">
            <label for="sandi-lama" class="form-label">Kata sandi sekarang</label>
            <input
              id="sandi-lama"
              v-model="isian.lama"
              type="password"
              class="form-control"
              :class="{ 'is-invalid': tampilkan('lama') }"
              autocomplete="current-password"
              aria-describedby="sandi-lama-galat"
              @blur="disentuh.lama = true"
            />
            <div id="sandi-lama-galat" class="invalid-feedback">{{ tampilkan('lama') }}</div>
          </div>
          <div class="mb-3">
            <label for="sandi-baru" class="form-label">Kata sandi baru</label>
            <input
              id="sandi-baru"
              v-model="isian.baru"
              type="password"
              class="form-control"
              :class="{ 'is-invalid': tampilkan('baru') }"
              autocomplete="new-password"
              aria-describedby="sandi-baru-bantuan sandi-baru-galat"
              @blur="disentuh.baru = true"
            />
            <div id="sandi-baru-galat" class="invalid-feedback">{{ tampilkan('baru') }}</div>
            <div id="sandi-baru-bantuan" class="form-text">
              Minimal {{ SANDI_MIN }} karakter. Beberapa kata acak yang mudah diingat sudah cukup kuat.
            </div>
          </div>
          <div>
            <label for="sandi-ulangi" class="form-label">Ulangi kata sandi baru</label>
            <input
              id="sandi-ulangi"
              v-model="isian.ulangi"
              type="password"
              class="form-control"
              :class="{ 'is-invalid': tampilkan('ulangi') }"
              autocomplete="new-password"
              aria-describedby="sandi-ulangi-galat"
              @blur="disentuh.ulangi = true"
            />
            <div id="sandi-ulangi-galat" class="invalid-feedback">{{ tampilkan('ulangi') }}</div>
          </div>
          <div v-if="galat" class="alert alert-danger mt-3 mb-0" role="alert">{{ galat }}</div>
        </div>
        <div class="card-footer text-end">
          <button type="submit" class="btn btn-primary" :disabled="sedang">
            <span v-if="sedang" class="spinner-border spinner-border-sm me-2" aria-hidden="true" />
            Ganti kata sandi
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
