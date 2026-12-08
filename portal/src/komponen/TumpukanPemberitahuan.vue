<script setup lang="ts">
// Tumpukan toast Tabler di pojok kanan bawah. Wadahnya selalu ada (meski kosong) supaya pembaca
// layar sudah memantau wilayah aria-live sebelum pesan pertama masuk.
import { IconCircleCheck } from '@tabler/icons-vue';
import { daftarPemberitahuan, tutupPemberitahuan } from '../pemberitahuan';
</script>

<template>
  <div class="toast-container position-fixed bottom-0 end-0 p-3" role="status" aria-live="polite">
    <div v-for="p in daftarPemberitahuan" :key="p.id" class="toast show" aria-atomic="true">
      <div class="toast-body d-flex align-items-start gap-2">
        <IconCircleCheck :size="20" class="text-green flex-shrink-0" aria-hidden="true" />
        <span class="flex-fill">{{ p.pesan }}</span>
        <button type="button" class="btn-close" aria-label="Tutup pemberitahuan" @click="tutupPemberitahuan(p.id)" />
      </div>
    </div>
  </div>
</template>
