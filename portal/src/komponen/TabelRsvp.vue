<script setup lang="ts">
// Daftar RSVP satu acara: saring per kehadiran, unduh CSV, hapus satu jawaban.
import { IconBrandWhatsapp, IconDownload, IconTrash, IconUsers } from '@tabler/icons-vue';
import { computed, onMounted, ref } from 'vue';
import { formatTelepon, formatWaktu, LENCANA_KEHADIRAN } from '../format';
import { pesanGalat } from '../layanan/api';
import { layananAdmin } from '../layanan/admin';
import type { Kehadiran, Rsvp } from '../tipe';
import KotakGalat from './KotakGalat.vue';
import { tanyaKonfirmasi } from './konfirmasi';

const props = defineProps<{ slug: string; zona: string }>();
const emit = defineEmits<{ berubah: [] }>();

const daftar = ref<Rsvp[]>([]);
const memuat = ref(true);
const galat = ref('');
const saring = ref<Kehadiran | 'semua'>('semua');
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

const PILIHAN: { nilai: Kehadiran | 'semua'; label: string }[] = [
  { nilai: 'semua', label: 'Semua' },
  { nilai: 'hadir', label: 'Hadir' },
  { nilai: 'ragu', label: 'Ragu' },
  { nilai: 'tidak', label: 'Tidak' },
];

const jumlahPer = computed(() => {
  const n: Record<Kehadiran | 'semua', number> = { semua: daftar.value.length, hadir: 0, ragu: 0, tidak: 0 };
  for (const r of daftar.value) n[r.kehadiran]++;
  return n;
});
const tampil = computed(() => (saring.value === 'semua' ? daftar.value : daftar.value.filter((r) => r.kehadiran === saring.value)));
const alamatCsv = computed(() => layananAdmin.alamatCsvRsvp(props.slug, zonaCsv.value));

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
  const terhapus = await tanyaKonfirmasi({
    judul: 'Hapus RSVP?',
    pesan: `Jawaban dari ${r.nama} dihapus permanen dan tidak ikut di rekap maupun CSV.`,
    labelSetuju: 'Hapus RSVP',
    jenis: 'bahaya',
    kerjakan: () => layananAdmin.hapusRsvp(r.id),
  });
  if (!terhapus) return;
  daftar.value = daftar.value.filter((x) => x.id !== r.id);
  emit('berubah');
}

onMounted(muat);
</script>

<template>
  <div class="card-body border-bottom d-flex flex-wrap gap-2 align-items-center">
    <div class="btn-group" role="group" aria-label="Saring menurut kehadiran">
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
    <div class="ms-auto d-flex gap-2 align-items-center">
      <label for="zona-csv" class="visually-hidden">Zona waktu di CSV</label>
      <select id="zona-csv" v-model="zonaCsv" class="form-select form-select-sm w-auto">
        <option v-for="z in pilihanZona" :key="z.nilai" :value="z.nilai">{{ z.label }}</option>
      </select>
      <a :href="alamatCsv" class="btn btn-sm" download><IconDownload :size="16" class="me-1" />Unduh CSV</a>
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
    <p class="empty-title">Belum ada RSVP</p>
    <p class="empty-subtitle text-secondary">Jawaban tamu muncul di sini setelah mereka mengisi form di undangan.</p>
  </div>

  <div v-else-if="tampil.length === 0" class="card-body text-secondary">Tidak ada RSVP dengan pilihan ini.</div>

  <div v-else class="table-responsive">
    <table class="table table-vcenter card-table">
      <thead>
        <tr>
          <th>Nama</th>
          <th>Kehadiran</th>
          <th class="text-end">Jumlah</th>
          <th>WhatsApp</th>
          <th class="d-none d-lg-table-cell">Pesan</th>
          <th class="d-none d-md-table-cell">Terakhir diubah</th>
          <th><span class="visually-hidden">Tindakan</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in tampil" :key="r.id">
          <td class="fw-medium teks-tamu kolom-nama">{{ r.nama }}</td>
          <td>
            <span class="badge" :class="LENCANA_KEHADIRAN[r.kehadiran].kelas">{{ LENCANA_KEHADIRAN[r.kehadiran].label }}</span>
          </td>
          <td class="text-end">{{ r.kehadiran === 'tidak' ? '–' : (r.jumlah ?? 1) }}</td>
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
          <td class="d-none d-lg-table-cell text-secondary small teks-tamu kolom-pesan">{{ r.pesan ?? '' }}</td>
          <td class="d-none d-md-table-cell text-secondary small tanpa-lipat">{{ formatWaktu(r.diperbarui) }}</td>
          <td class="text-end">
            <button
              type="button"
              class="btn btn-ghost-danger btn-icon btn-sm"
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
</template>
