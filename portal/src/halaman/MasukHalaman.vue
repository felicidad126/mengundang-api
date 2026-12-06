<script setup lang="ts">
import { IconEye, IconEyeOff } from '@tabler/icons-vue';
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { pesanGalat } from '../layanan/api';
import { layananAdmin } from '../layanan/admin';
import { tujuanAman } from '../router';
import { catatMasuk } from '../sesi';

const route = useRoute();
const router = useRouter();
const logo = `${import.meta.env.BASE_URL}favicon.svg`;

const email = ref('');
const sandi = ref('');
const lihatSandi = ref(false);
const sedang = ref(false);
const galat = ref('');

async function masuk() {
  if (sedang.value) return;
  galat.value = '';
  if (!email.value.trim() || !sandi.value) {
    galat.value = 'Isi email dan kata sandi.';
    return;
  }
  sedang.value = true;
  try {
    const { admin } = await layananAdmin.masuk(email.value, sandi.value);
    catatMasuk(admin);
    await router.replace(tujuanAman(route.query.kembali));
  } catch (e) {
    galat.value = pesanGalat(e);
    sandi.value = '';
  } finally {
    sedang.value = false;
  }
}
</script>

<template>
  <div class="page page-center">
    <div class="container container-tight py-4">
      <div class="text-center mb-4">
        <span class="navbar-brand navbar-brand-autodark">
          <img :src="logo" width="36" height="36" alt="" class="me-2" />
          Mengundang by Helonoia
        </span>
      </div>
      <div class="card card-md">
        <div class="card-body">
          <h1 class="h2 text-center mb-4">Masuk ke portal admin</h1>
          <form novalidate @submit.prevent="masuk">
            <div class="mb-3">
              <label for="email" class="form-label">Email</label>
              <input
                id="email"
                v-model="email"
                type="email"
                class="form-control"
                autocomplete="username"
                inputmode="email"
                autocapitalize="off"
                spellcheck="false"
                required
              />
            </div>
            <div class="mb-3">
              <label for="sandi" class="form-label">Kata sandi</label>
              <div class="input-group input-group-flat">
                <input
                  id="sandi"
                  v-model="sandi"
                  :type="lihatSandi ? 'text' : 'password'"
                  class="form-control"
                  autocomplete="current-password"
                  required
                />
                <span class="input-group-text">
                  <button
                    type="button"
                    class="btn btn-link link-secondary p-0"
                    :aria-label="lihatSandi ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
                    :aria-pressed="lihatSandi"
                    @click="lihatSandi = !lihatSandi"
                  >
                    <IconEyeOff v-if="lihatSandi" :size="18" />
                    <IconEye v-else :size="18" />
                  </button>
                </span>
              </div>
            </div>
            <div v-if="galat" class="alert alert-danger" role="alert">{{ galat }}</div>
            <button type="submit" class="btn btn-primary w-100" :disabled="sedang">
              <span v-if="sedang" class="spinner-border spinner-border-sm me-2" aria-hidden="true" />
              Masuk
            </button>
          </form>
        </div>
      </div>
      <p class="text-center text-secondary small mt-3">
        Lupa kata sandi? Minta pemilik server menjalankan <code>admin:sandi</code>.
      </p>
    </div>
  </div>
</template>
