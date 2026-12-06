// Build portal admin: `pnpm build:portal` menulis ke dist/portal, yang disajikan API di /admin/.
// Pengembangan: `pnpm dev:portal` (Vite di :5173, /api diteruskan ke API lokal di :3000).
import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: '/admin/',
  plugins: [vue()],
  build: {
    outDir: fileURLToPath(new URL('../dist/portal', import.meta.url)),
    emptyOutDir: true,
    sourcemap: false,
    // Jangan sisipkan font atau gambar sebagai data: URI; CSP portal hanya mengizinkan font dari 'self'.
    assetsInlineLimit: 0,
  },
  server: {
    port: 5173,
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
});
