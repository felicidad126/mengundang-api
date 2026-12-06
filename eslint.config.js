// Lint tanpa informasi tipe, jadi bisa jalan sebelum build; cek tipe dikerjakan `pnpm build`.
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import pluginVue from 'eslint-plugin-vue';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist/', 'coverage/']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
  // Portal admin (Vue 3, berjalan di browser). Aturan kebenaran saja, tanpa aturan format, sama seperti kode API.
  pluginVue.configs['flat/essential'],
  {
    files: ['portal/src/**/*.{ts,vue}'],
    languageOptions: { globals: globals.browser, parserOptions: { parser: tseslint.parser } },
  },
);
