<script setup lang="ts">
// Galat saat memuat data, dengan tombol untuk mencoba lagi.
import { IconAlertTriangle, IconRefresh } from '@tabler/icons-vue';

defineProps<{ pesan: string }>();
const emit = defineEmits<{ ulangi: [] }>();
</script>

<template>
  <div class="alert alert-danger d-flex flex-wrap align-items-center gap-3 mb-0" role="alert">
    <IconAlertTriangle :size="24" aria-hidden="true" />
    <div class="flex-fill">{{ pesan }}</div>
    <button type="button" class="btn btn-sm" @click="emit('ulangi')"><IconRefresh :size="16" class="me-1" />Coba lagi</button>
  </div>
</template>
