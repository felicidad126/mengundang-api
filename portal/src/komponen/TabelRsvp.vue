<script setup lang="ts">
// Daftar RSVP satu acara: cari, saring per kehadiran, unduh CSV, hapus satu jawaban.
// Di layar lebar berupa tabel; di bawah 768 px berupa daftar bertumpuk supaya tiap RSVP terbaca utuh.
import { IconBrandWhatsapp, IconDownload, IconSearch, IconTrash, IconUsers } from '@tabler/icons-vue';
import { useMediaQuery } from '@vueuse/core';
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue';
import { formatTelepon, formatWaktu, LENCANA_KEHADIRAN, saringRsvp, URUTAN_KEHADIRAN } from '../format';
import { pesanGalat } from '../layanan/api';
import { layananAdmin } from '../layanan/admin';
import { beriTahu } from '../pemberitahuan';
import type { Kehadiran, Rsvp } from '../tipe';
import KotakGalat from './KotakGalat.vue';
import { tanyaKonfirmasi } from './konfirmasi';

const props = defineProps<{ slug: string; zona: string }>();
const emit = defineEmits<{ berubah: [] }>();

const daftar = ref<Rsvp[]>([]);
const memuat = ref(true);
const galat = ref('');
const saring = ref<Kehadiran | 'semua'>('semua');
const kata = ref('');
const layarLebar = useMediaQuery('(min-width: 768px)');
const akar = useTemplateRef<HTMLElement>('akar');
const pesanKosong = useTemplateRef<HTMLElement>('pesanKosong');
// CSV memakai zona acara bila tidak dipilih lain.
const zonaCsv = ref(props.zona);
const ZONA_CSV = [
  { nilai: 'Asia/Jakarta', label: 'WIB' },
  { nilai: 'Asia/Makassar', label: 'WITA' },
  { nilai: 'Asia/Jayapura', label: 'WIT' },
];
const pilihanZona = computed(() =>
  ZONA_CSV.some((z) => z.nilai === props.zona) ? ZONA_CSV : [{ nilai: props.zona, label: props.zona }, ...ZONA_CSV],
);

// Label sama dengan pil kehadiran di tabel, supaya satu kosakata dipakai di semua tempat.
const PILIHAN: { nilai: Kehadiran | 'semua'; label: string }[] = [
  { nilai: 'semua', label: 'Semua' },
  ...URUTAN_KEHADIRAN.map((k) => ({ nilai: k, label: LENCANA_KEHADIRAN[k].label })),
];

const jumlahPer = computed(() => {
  const n: Record<Kehadiran | 'semua', number> = { semua: daftar.value.length, hadir: 0, ragu: 0, tidak: 0 };
  for (const r of daftar.value) n[r.kehadiran]++;
  return n;
});
const tampil = computed(() => saringRsvp(daftar.value, saring.value, kata.value));
const alamatCsv = computed(() => layananAdmin.alamatCsvRsvp(props.slug, zonaCsv.value));
const jumlahOrang = (r: Rsvp) => (r.kehadiran === 'tidak' ? null : (r.jumlah ?? 1));

function tampilkanSemua() {
  saring.value = 'semua';
  kata.value = '';
}

async function muat() {
  memuat.value = true;
  galat.value = '';
  try {
    daftar.value = (await layananAdmin.daftarRsvp(props.slug)).rsvp;
  } catch (e) {
    galat.value = pesanGalat(e);
  } finally {
    memuat.value = false;
  }
}

async function hapus(r: Rsvp) {
  // Fokus pindah ke tombol hapus baris berikutnya (atau sebelumnya bila ini baris terakhir).
  const urutan = tampil.value;
  const i = urutan.findIndex((x) => x.id === r.id);
  const berikut = urutan[i + 1] ?? urutan[i - 1];
  const terhapus = await tanyaKonfirmasi({
    judul: 'Hapus RSVP?',
    pesan: `Jawaban dari ${r.nama} dihapus permanen dan tidak ikut di rekap maupun CSV.`,
    labelSetuju: 'Hapus RSVP',
    jenis: 'bahaya',
    kerjakan: () => layananAdmin.hapusRsvp(r.id),
  });
  if (!terhapus) return;
  daftar.value = daftar.value.filter((x) => x.id !== r.id);
  beriTahu(`RSVP dari ${r.nama} dihapus.`);
  emit('berubah');
  await nextTick();
  const tombol = berikut && akar.value?.querySelector<HTMLElement>(`[data-hapus="${berikut.id}"]`);
  (tombol || pesanKosong.value)?.focus();
}

onMounted(muat);
</script>

<template>
  <div ref="akar">
    <div v-if="!memuat && !galat && daftar.length > 0" class="card-body border-bottom d-flex flex-wrap gap-2 align-items-center">
      <label for="cari-rsvp" class="visually-hidden">Cari nama atau nomor WhatsApp</label>
      <div class="input-icon kotak-cari">
        <span class="input-icon-addon"><IconSearch :size="16" /></span>
        <input
          id="cari-rsvp"
          v-model="kata"
          type="search"
          class="form-control form-control-sm"
          placeholder="Cari nama atau nomor"
          autocomplete="off"
        />
      </div>
      <div v-if="layarLebar" class="btn-group" role="group" aria-label="Saring menurut kehadiran">
        <button
          v-for="p in PILIHAN"
          :key="p.nilai"
          type="button"
          class="btn btn-sm"
          :class="{ active: saring === p.nilai }"
          :aria-pressed="saring === p.nilai"
          @click="saring = p.nilai"
        >
          {{ p.label }} <span class="badge bg-secondary-lt ms-1">{{ jumlahPer[p.nilai] }}</span>
        </button>
      </div>
      <template v-else>
        <label for="saring-rsvp" class="visually-hidden">Saring menurut kehadiran</label>
        <select id="saring-rsvp" v-model="saring" class="form-select form-select-sm w-auto flex-fill">
          <option v-for="p in PILIHAN" :key="p.nilai" :value="p.nilai">{{ p.label }} ({{ jumlahPer[p.nilai] }})</option>
        </select>
      </template>
      <div class="ms-auto d-flex gap-2 align-items-center">
        <label for="zona-csv" class="visually-hidden">Zona waktu di CSV</label>
        <select id="zona-csv" v-model="zonaCsv" class="form-select form-select-sm w-auto">
          <option v-for="z in pilihanZona" :key="z.nilai" :value="z.nilai">{{ z.label }}</option>
        </select>
        <!-- Di HP hanya ikon, supaya saringan, zona, dan unduhan muat satu baris. -->
        <a :href="alamatCsv" class="btn btn-sm" download aria-label="Unduh CSV" title="Unduh CSV">
          <IconDownload :size="16" class="me-sm-1" /><span class="d-none d-sm-inline">Unduh CSV</span>
        </a>
      </div>
    </div>

    <div v-if="galat" class="card-body"><KotakGalat :pesan="galat" @ulangi="muat" /></div>

    <div v-else-if="memuat" class="card-body placeholder-glow" aria-busy="true" aria-label="Memuat RSVP">
      <div v-for="i in 3" :key="i" class="d-flex gap-3 py-2">
        <span class="placeholder col-3" /><span class="placeholder col-2" /><span class="placeholder col-4" />
      </div>
    </div>

    <div v-else-if="daftar.length === 0" class="empty">
      <div class="empty-icon"><IconUsers :size="48" stroke-width="1.5" /></div>
      <p ref="pesanKosong" class="empty-title" tabindex="-1">Belum ada RSVP</p>
      <p class="empty-subtitle text-secondary">Jawaban tamu muncul di sini setelah mereka mengisi form di undangan.</p>
    </div>

    <div v-else-if="tampil.length === 0" class="card-body">
      <p ref="pesanKosong" class="text-secondary" tabindex="-1">
        <template v-if="kata.trim()">Tidak ada RSVP yang cocok dengan “{{ kata.trim() }}”.</template>
        <template v-else>Tidak ada RSVP dengan pilihan ini.</template>
      </p>
      <button type="button" class="btn btn-sm" @click="tampilkanSemua">Tampilkan semua RSVP</button>
    </div>

    <div v-else-if="layarLebar" class="table-responsive">
      <table class="table table-vcenter card-table">
        <thead>
          <tr>
            <th>Nama</th>
            <th>Kehadiran</th>
            <th class="text-end">Jumlah</th>
            <th>WhatsApp</th>
            <th class="d-none d-lg-table-cell">Pesan</th>
            <th>Terakhir diubah</th>
            <th><span class="visually-hidden">Tindakan</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in tampil" :key="r.id">
            <td class="fw-medium teks-tamu kolom-nama">{{ r.nama }}</td>
            <td>
              <span class="badge" :class="LENCANA_KEHADIRAN[r.kehadiran].kelas">{{ LENCANA_KEHADIRAN[r.kehadiran].label }}</span>
            </td>
            <td class="text-end">{{ jumlahOrang(r) ?? '–' }}</td>
            <td class="tanpa-lipat">
              <a
                v-if="r.telepon"
                :href="`https://wa.me/${r.telepon}`"
                target="_blank"
                rel="noopener noreferrer"
                class="d-inline-flex align-items-center"
              >
                <IconBrandWhatsapp :size="16" class="me-1" />{{ formatTelepon(r.telepon) }}
              </a>
              <span v-else class="text-secondary">–</span>
            </td>
            <td class="d-none d-lg-table-cell teks-tamu kolom-pesan">{{ r.pesan ?? '' }}</td>
            <td class="text-secondary small tanpa-lipat">{{ formatWaktu(r.diperbarui) }}</td>
            <td class="text-end">
              <button
                type="button"
                class="btn btn-ghost-secondary btn-icon btn-sm tombol-hapus"
                :data-hapus="r.id"
                :aria-label="`Hapus RSVP dari ${r.nama}`"
                title="Hapus RSVP"
                @click="hapus(r)"
              >
                <IconTrash :size="18" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <ul v-else class="list-group list-group-flush">
      <!-- Sama dengan daftar ucapan: tindakan baris (hapus) di kanan atas, tombol WhatsApp di bawah. -->
      <li v-for="r in tampil" :key="r.id" class="list-group-item">
        <div class="d-flex align-items-center gap-2">
          <span class="fw-medium teks-tamu me-auto">{{ r.nama }}</span>
          <span class="badge" :class="LENCANA_KEHADIRAN[r.kehadiran].kelas">{{ LENCANA_KEHADIRAN[r.kehadiran].label }}</span>
          <button
            type="button"
            class="btn btn-ghost-secondary btn-icon tombol-hapus tombol-sentuh"
            :data-hapus="r.id"
            :aria-label="`Hapus RSVP dari ${r.nama}`"
            title="Hapus RSVP"
            @click="hapus(r)"
          >
            <IconTrash :size="18" />
          </button>
        </div>
        <div class="small text-secondary">
          <template v-if="jumlahOrang(r) !== null">{{ jumlahOrang(r) }} orang · </template>Diubah {{ formatWaktu(r.diperbarui) }}
        </div>
        <p v-if="r.pesan" class="teks-tamu mt-2 mb-0">{{ r.pesan }}</p>
        <a
          v-if="r.telepon"
          :href="`https://wa.me/${r.telepon}`"
          target="_blank"
          rel="noopener noreferrer"
          class="btn tombol-sentuh mt-2"
        >
          <IconBrandWhatsapp :size="18" class="me-2 text-green" />{{ formatTelepon(r.telepon) }}
        </a>
      </li>
    </ul>
  </div>
</template>
