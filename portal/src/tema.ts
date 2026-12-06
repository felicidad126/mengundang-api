// Tema terang/gelap Tabler (atribut data-bs-theme di <html>). Pilihan disimpan di perangkat;
// tanpa pilihan, mengikuti setelan perangkat.
import { ref, watch } from 'vue';

export type Tema = 'light' | 'dark';

const KUNCI = 'mengundang-admin-tema';

function bacaTersimpan(): Tema | null {
  try {
    const nilai = localStorage.getItem(KUNCI);
    return nilai === 'light' || nilai === 'dark' ? nilai : null;
  } catch {
    return null;
  }
}

export const tema = ref<Tema>(bacaTersimpan() ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

export function pasangTema() {
  const terapkan = (t: Tema) => document.documentElement.setAttribute('data-bs-theme', t);
  terapkan(tema.value);
  watch(tema, (t) => {
    terapkan(t);
    try {
      localStorage.setItem(KUNCI, t);
    } catch {
      // Penyimpanan diblokir browser: tema tetap berlaku sampai halaman ditutup.
    }
  });
}

export function gantiTema() {
  tema.value = tema.value === 'dark' ? 'light' : 'dark';
}
