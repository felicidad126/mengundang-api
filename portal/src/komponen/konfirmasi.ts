// tanyaKonfirmasi(): membuka KonfirmasiModal dan selesai dengan true bila tindakan berhasil
// dikerjakan, atau false bila dibatalkan (Batal, tombol tutup, Esc, atau klik di luar).
import { watch } from 'vue';
import { useModal } from 'vue-final-modal';
import KonfirmasiModal from './KonfirmasiModal.vue';

export interface OpsiKonfirmasi {
  judul: string;
  pesan: string;
  labelSetuju: string;
  jenis: 'bahaya' | 'info';
  ketikUlang?: string;
  kerjakan: () => Promise<void>;
}

export function tanyaKonfirmasi(opsi: OpsiKonfirmasi): Promise<boolean> {
  return new Promise((selesai) => {
    let berhasil = false;
    const modal = useModal({
      component: KonfirmasiModal,
      attrs: { ...opsi, onSetuju: () => (berhasil = true) },
    });
    // Selesai setelah animasi tutup berakhir, apa pun cara menutupnya.
    const berhenti = watch(modal.status, (status) => {
      if (status !== 'closed') return;
      berhenti();
      modal.destroy();
      selesai(berhasil);
    });
    void modal.open();
  });
}
