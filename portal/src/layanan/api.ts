// Pemanggil /api/admin. Semua galat dari server berbentuk { galat, pesan }, ditambah `kolom` bila
// galatnya milik satu kolom isian; pesannya sudah ditulis untuk manusia, jadi langsung ditampilkan.

export class GalatApi extends Error {
  constructor(
    readonly status: number,
    readonly kode: string,
    message: string,
    /** Kolom isian yang salah (mis. "slug"), bila server menyebutkannya. */
    readonly kolom?: string,
  ) {
    super(message);
  }
}

type Metode = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

let saatSesiBerakhir: (() => void) | undefined;

/** Dipanggil sekali oleh router: apa yang terjadi bila server menjawab sesi sudah berakhir. */
export function aturSaatSesiBerakhir(fn: () => void) {
  saatSesiBerakhir = fn;
}

export const AWALAN_API = '/api/admin';

export async function minta<T>(metode: Metode, jalur: string, badan?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${AWALAN_API}${jalur}`, {
      method: metode,
      // Content-Type hanya bila ada badan: server menolak JSON kosong.
      headers: badan === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: badan === undefined ? undefined : JSON.stringify(badan),
      credentials: 'same-origin',
    });
  } catch {
    throw new GalatApi(0, 'jaringan', 'Tidak bisa terhubung ke server. Periksa koneksi internet, lalu coba lagi.');
  }
  if (res.status === 204) return undefined as T;
  const isi = (await res.json().catch(() => null)) as { galat?: string; pesan?: string; kolom?: string } | null;
  if (!res.ok) {
    if (res.status === 401 && isi?.galat === 'belum_masuk') saatSesiBerakhir?.();
    // 429 tanpa badan JSON datang dari pembatas laju nginx, bukan dari API.
    const pesanBawaan =
      res.status === 429
        ? 'Terlalu banyak permintaan dalam waktu singkat. Tunggu sebentar, lalu coba lagi.'
        : 'Terjadi kesalahan di server. Coba lagi sebentar lagi.';
    throw new GalatApi(res.status, isi?.galat ?? 'galat_server', isi?.pesan ?? pesanBawaan, isi?.kolom);
  }
  return isi as T;
}

/** Pesan untuk ditampilkan dari galat apa pun. */
export function pesanGalat(e: unknown): string {
  return e instanceof GalatApi ? e.message : 'Terjadi kesalahan. Muat ulang halaman, lalu coba lagi.';
}
