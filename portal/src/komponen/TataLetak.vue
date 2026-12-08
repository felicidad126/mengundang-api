<script setup lang="ts">
import { IconChevronDown, IconKey, IconLogout, IconMoon, IconSun } from '@tabler/icons-vue';
import { onClickOutside, onKeyStroke } from '@vueuse/core';
import { ref, useTemplateRef } from 'vue';
import { useRouter } from 'vue-router';
import { layananAdmin } from '../layanan/admin';
import { adminAktif, catatKeluar } from '../sesi';
import { gantiTema, tema } from '../tema';

const router = useRouter();
const logo = `${import.meta.env.BASE_URL}favicon.svg`;
const menuTerbuka = ref(false);
const menu = useTemplateRef('menu');
const keluarSedang = ref(false);

onClickOutside(menu, () => (menuTerbuka.value = false));
// Esc menutup menu; bila fokus ada di dalam menu, fokus kembali ke tombolnya.
onKeyStroke('Escape', () => {
  if (!menuTerbuka.value) return;
  const diDalam = menu.value?.contains(document.activeElement);
  menuTerbuka.value = false;
  if (diDalam) menu.value?.querySelector<HTMLElement>('button')?.focus();
});

async function keluar() {
  keluarSedang.value = true;
  try {
    await layananAdmin.keluar();
  } catch {
    // Cookie tetap dihapus server saat sesi dipakai lagi; yang penting portal kembali ke halaman masuk.
  }
  catatKeluar();
  menuTerbuka.value = false;
  keluarSedang.value = false;
  await router.replace({ name: 'masuk' });
}

const inisial = (nama: string) =>
  nama
    .split(/\s+/)
    .slice(0, 2)
    .map((k) => k.charAt(0).toUpperCase())
    .join('');
</script>

<template>
  <div class="page">
    <header class="navbar navbar-expand d-print-none">
      <div class="container-xl">
        <RouterLink :to="{ name: 'daftar-acara' }" class="navbar-brand me-3">
          <img :src="logo" width="28" height="28" alt="" class="me-2" />
          <span>Mengundang <span class="text-secondary fw-normal d-none d-sm-inline">· Admin</span></span>
        </RouterLink>

        <div class="navbar-nav flex-row ms-auto align-items-center gap-1">
          <button
            type="button"
            class="btn btn-ghost-secondary btn-icon"
            :aria-label="tema === 'dark' ? 'Pakai tema terang' : 'Pakai tema gelap'"
            :title="tema === 'dark' ? 'Tema terang' : 'Tema gelap'"
            @click="gantiTema"
          >
            <IconSun v-if="tema === 'dark'" :size="20" />
            <IconMoon v-else :size="20" />
          </button>

          <div v-if="adminAktif" ref="menu" class="nav-item dropdown">
            <button
              type="button"
              class="nav-link d-flex lh-1 p-1 px-2 btn btn-ghost-secondary"
              :aria-expanded="menuTerbuka"
              aria-controls="menu-akun"
              @click="menuTerbuka = !menuTerbuka"
            >
              <span class="avatar avatar-sm bg-primary-lt">{{ inisial(adminAktif.nama) }}</span>
              <span class="d-none d-md-block ps-2 text-start">
                <span class="d-block">{{ adminAktif.nama }}</span>
                <span class="d-block mt-1 small text-secondary">{{ adminAktif.email }}</span>
              </span>
              <IconChevronDown :size="16" class="ms-1 align-self-center" />
            </button>
            <div v-if="menuTerbuka" id="menu-akun" class="dropdown-menu dropdown-menu-end dropdown-menu-arrow show">
              <RouterLink :to="{ name: 'ganti-sandi' }" class="dropdown-item" @click="menuTerbuka = false">
                <IconKey :size="18" class="dropdown-item-icon" />Ganti kata sandi
              </RouterLink>
              <div class="dropdown-divider" />
              <button type="button" class="dropdown-item" :disabled="keluarSedang" @click="keluar">
                <IconLogout :size="18" class="dropdown-item-icon" />Keluar
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>

    <div class="page-wrapper">
      <slot />
      <footer class="footer footer-transparent d-print-none">
        <div class="container-xl text-secondary small">Mengundang by Helonoia · Portal admin</div>
      </footer>
    </div>
  </div>
</template>

<style scoped>
/* Menu akun menempel ke tombolnya (Tabler memosisikannya lewat JS, yang tidak dipakai di sini). */
.dropdown-menu.show {
  position: absolute;
  inset-inline-end: 0;
  top: calc(100% + 0.25rem);
}
</style>
