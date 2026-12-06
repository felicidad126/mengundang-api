<script setup lang="ts">
import { IconCheck, IconCopy } from '@tabler/icons-vue';
import { ref } from 'vue';

const props = defineProps<{ teks: string; label?: string }>();
const status = ref<'diam' | 'tersalin' | 'gagal'>('diam');
let pewaktu: ReturnType<typeof setTimeout> | undefined;

async function salin() {
  try {
    await navigator.clipboard.writeText(props.teks);
    status.value = 'tersalin';
  } catch {
    // Clipboard butuh HTTPS dan izin browser; teksnya tetap bisa dipilih lalu disalin manual.
    status.value = 'gagal';
  }
  clearTimeout(pewaktu);
  pewaktu = setTimeout(() => (status.value = 'diam'), 2500);
}
</script>

<template>
  <button type="button" class="btn" @click="salin">
    <IconCheck v-if="status === 'tersalin'" :size="18" class="me-1 text-success" />
    <IconCopy v-else :size="18" class="me-1" />
    <span aria-live="polite">{{
      status === 'tersalin' ? 'Tersalin' : status === 'gagal' ? 'Salin manual' : (label ?? 'Salin')
    }}</span>
  </button>
</template>
