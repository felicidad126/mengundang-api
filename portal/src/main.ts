import '@tabler/core/dist/css/tabler.min.css';
import 'vue-final-modal/style.css';
import './gaya.css';
import { createApp } from 'vue';
import { createVfm } from 'vue-final-modal';
import App from './App.vue';
import { router } from './router';
import { pasangTema } from './tema';

// Tema dipasang sebelum aplikasi tampil, supaya tidak berkedip terang lalu gelap.
pasangTema();
createApp(App).use(createVfm()).use(router).mount('#app');
