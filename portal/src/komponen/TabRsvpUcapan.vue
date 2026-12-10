<script setup lang="ts">
// Kartu bertab RSVP dan Ucapan di halaman detail acara. Tab yang dipilih tersimpan di alamat (#ucapan),
// jadi tetap terbuka setelah halaman dimuat ulang.
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { Acara } from '../tipe';
import DaftarUcapan from './DaftarUcapan.vue';
import TabelRsvp from './TabelRsvp.vue';

defineProps<{ acara: Acara }>();
const emit = defineEmits<{ berubah: [] }>();
const route = useRoute();
const router = useRouter();

type Tab = 'rsvp' | 'ucapan';
const tab = ref<Tab>(route.hash === '#ucapan' ? 'ucapan' : 'rsvp');

function pilihTab(t: Tab) {
  tab.value = t;
  void router.replace({ query: route.query, hash: t === 'ucapan' ? '#ucapan' : '' });
}

// Pola tab WAI-ARIA: panah kiri/kanan berpindah (melingkar), Home dan End ke ujung.
function tombolTab(e: KeyboardEvent) {
  const tujuan: Record<string, Tab> = {
    ArrowRight: tab.value === 'rsvp' ? 'ucapan' : 'rsvp',
    ArrowLeft: tab.value === 'rsvp' ? 'ucapan' : 'rsvp',
    Home: 'rsvp',
    End: 'ucapan',
  };
  const t = tujuan[e.key];
  if (!t) return;
  e.preventDefault();
  pilihTab(t);
  document.getElementById(`tab-${t}`)?.focus();
}
</script>

<template>
  <div class="card">
    <div class="card-header">
      <ul class="nav nav-tabs card-header-tabs" role="tablist">
        <li class="nav-item" role="presentation">
          <button
            id="tab-rsvp"
            type="button"
            class="nav-link"
            :class="{ active: tab === 'rsvp' }"
            role="tab"
            :aria-selected="tab === 'rsvp'"
            :tabindex="tab === 'rsvp' ? 0 : -1"
            aria-controls="panel-rsvp"
            @click="pilihTab('rsvp')"
            @keydown="tombolTab"
          >
            RSVP <span class="badge bg-secondary-lt ms-2">{{ acara.rsvp }}</span>
          </button>
        </li>
        <li class="nav-item" role="presentation">
          <button
            id="tab-ucapan"
            type="button"
            class="nav-link"
            :class="{ active: tab === 'ucapan' }"
            role="tab"
            :aria-selected="tab === 'ucapan'"
            :tabindex="tab === 'ucapan' ? 0 : -1"
            aria-controls="panel-ucapan"
            @click="pilihTab('ucapan')"
            @keydown="tombolTab"
          >
            Ucapan <span class="badge bg-secondary-lt ms-2">{{ acara.ucapan }}</span>
          </button>
        </li>
      </ul>
    </div>
    <div v-if="tab === 'rsvp'" id="panel-rsvp" role="tabpanel" aria-labelledby="tab-rsvp">
      <TabelRsvp :slug="acara.slug" :zona="acara.zona" @berubah="emit('berubah')" />
    </div>
    <div v-else id="panel-ucapan" role="tabpanel" aria-labelledby="tab-ucapan">
      <DaftarUcapan :slug="acara.slug" />
    </div>
  </div>
</template>
