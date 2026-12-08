<script setup lang="ts">
import { ModalsContainer } from 'vue-final-modal';
import { useRoute } from 'vue-router';
import TumpukanPemberitahuan from './komponen/TumpukanPemberitahuan.vue';
import TataLetak from './komponen/TataLetak.vue';

const route = useRoute();
</script>

<template>
  <!-- Halaman masuk berdiri sendiri; halaman lain memakai kepala portal. -->
  <RouterView v-if="route.meta.publik" />
  <TataLetak v-else>
    <RouterView />
  </TataLetak>
  <ModalsContainer />
  <TumpukanPemberitahuan />
</template>
