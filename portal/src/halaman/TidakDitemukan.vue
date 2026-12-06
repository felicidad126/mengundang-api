<script setup lang="ts">
import { IconMapOff } from '@tabler/icons-vue';
</script>

<template>
  <div class="page-body">
    <div class="container-xl">
      <div class="card">
        <div class="empty">
          <div class="empty-icon"><IconMapOff :size="48" stroke-width="1.5" /></div>
          <p class="empty-title">Halaman tidak ditemukan</p>
          <p class="empty-subtitle text-secondary">Alamat ini tidak ada di portal admin.</p>
          <div class="empty-action">
            <RouterLink :to="{ name: 'daftar-acara' }" class="btn btn-primary">Ke daftar acara</RouterLink>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
