<script setup lang="ts">
// Rekap satu acara dalam satu kartu: jumlah tamu yang hadir, lalu sebaran jawaban RSVP
// (Hadir, Masih ragu, Tidak hadir) sebagai batang dan legenda. Jumlah ucapan ada di tab Ucapan.
import { computed } from 'vue';
import { LENCANA_KEHADIRAN, URUTAN_KEHADIRAN } from '../format';
import type { Acara } from '../tipe';

const props = defineProps<{ acara: Acara }>();

const bagian = computed(() => {
  // API memberi jumlah jawaban "tidak" dan "ragu"; sisanya jawaban "hadir".
  const jumlah = { hadir: props.acara.rsvp - props.acara.tidak - props.acara.ragu, ragu: props.acara.ragu, tidak: props.acara.tidak };
  return URUTAN_KEHADIRAN.map((k) => ({
    kehadiran: k,
    ...LENCANA_KEHADIRAN[k],
    jumlah: jumlah[k],
    lebar: props.acara.rsvp > 0 ? `${(jumlah[k] / props.acara.rsvp) * 100}%` : '0%',
  }));
});
</script>

<template>
  <div class="card">
    <div class="card-body">
      <div class="row g-3 align-items-center">
        <div class="col-12 col-md-auto pe-md-5">
          <div class="subheader">Tamu hadir</div>
          <div class="d-flex align-items-baseline gap-1">
            <span class="h1 mb-0">{{ acara.hadir_orang }}</span>
            <span class="text-secondary">orang</span>
          </div>
        </div>
        <div class="col">
          <div class="subheader mb-2">{{ acara.rsvp }} jawaban RSVP</div>
          <template v-if="acara.rsvp > 0">
            <!-- Angkanya ada di legenda; batang hanya gambaran, jadi tidak dibacakan. -->
            <div class="progress progress-separated mb-2" aria-hidden="true">
              <div
                v-for="b in bagian"
                :key="b.kehadiran"
                class="progress-bar"
                :class="b.batang"
                :style="{ width: b.lebar }"
              />
            </div>
            <div class="legend-list">
              <span v-for="b in bagian" :key="b.kehadiran" class="legend" :class="b.legenda">
                <span class="legend-dot" />{{ b.label }} <span class="legend-value">{{ b.jumlah }}</span>
              </span>
            </div>
          </template>
          <p v-else class="text-secondary mb-0">Belum ada tamu yang menjawab.</p>
        </div>
      </div>
    </div>
  </div>
</template>
