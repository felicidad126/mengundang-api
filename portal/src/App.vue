<script setup lang="ts">
import { ModalsContainer } from 'vue-final-modal';
import { useRoute } from 'vue-router';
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
</template>
