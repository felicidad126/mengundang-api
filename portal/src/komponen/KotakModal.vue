<script setup lang="ts">
// Satu-satunya pembungkus modal di portal: <VueFinalModal> berisi markup modal Tabler.
// Prop dan event dari useModal() (modelValue, beforeClose, closed, ...) diteruskan apa adanya ke
// <VueFinalModal> sebagai atribut, jadi komponen ini sengaja tidak mendeklarasikannya (dan akar
// template harus tetap satu elemen, tanpa komentar di sebelahnya).
//
// Kelas .modal di akar: variabel CSS modal Tabler (lebar, latar, sudut) didefinisikan di .modal,
// jadi .modal-dialog dan .modal-content tanpa induk itu tampil tanpa kotak. d-flex (ber-!important)
// menimpa display: none milik .modal; posisi dan z-index tetap diatur vue-final-modal.
import { useId } from 'vue';
import { VueFinalModal } from 'vue-final-modal';

defineProps<{ judul: string; ukuran?: 'sm' | 'md' }>();
const idJudul = useId();
</script>

<template>
  <VueFinalModal
    class="modal d-flex align-items-center justify-content-center"
    content-class="modal-dialog w-100 m-3"
    :class="{ 'kotak-modal--kecil': ukuran === 'sm' }"
    :aria-labelledby="idJudul"
  >
    <template #default="{ close }">
      <div class="modal-content">
        <div class="modal-header">
          <h2 :id="idJudul" class="modal-title">{{ judul }}</h2>
          <button type="button" class="btn-close" aria-label="Tutup" @click="close" />
        </div>
        <slot :tutup="close" />
      </div>
    </template>
  </VueFinalModal>
</template>

<style scoped>
.kotak-modal--kecil :deep(.modal-dialog) {
  max-width: 26rem;
}
</style>
