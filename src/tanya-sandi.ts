// Membaca kata sandi untuk perintah admin:buat dan admin:sandi. Kata sandi tidak pernah lewat
// argumen perintah, supaya tidak tersimpan di riwayat shell atau terlihat di daftar proses.
//   - Di terminal: diketik dua kali tanpa ditampilkan.
//   - Tanpa terminal (mis. `docker compose run -T ... <<<"$SANDI"`): baris pertama stdin.
import { GalatAdmin } from './admin.js';

function bacaTersembunyi(tanya: string): Promise<string> {
  const input = process.stdin;
  return new Promise((resolve, reject) => {
    let isi = '';
    const selesai = () => {
      input.off('data', ketik);
      input.setRawMode(false);
      input.pause();
      process.stderr.write('\n');
    };
    const ketik = (potongan: string) => {
      for (const c of potongan) {
        if (c === '\r' || c === '\n') {
          selesai();
          resolve(isi);
          return;
        }
        if (c === '\u0003' || c === '\u0004') {
          selesai();
          reject(new GalatAdmin('dibatalkan'));
          return;
        }
        if (c === '\u007f' || c === '\b') isi = isi.slice(0, -1);
        else isi += c;
      }
    };
    process.stderr.write(tanya);
    input.setEncoding('utf8');
    input.setRawMode(true);
    input.resume();
    input.on('data', ketik);
  });
}

async function barisPertamaStdin(): Promise<string> {
  let isi = '';
  process.stdin.setEncoding('utf8');
  for await (const potongan of process.stdin) {
    isi += potongan as string;
    if (isi.includes('\n')) break;
  }
  return isi.split(/\r?\n/)[0] ?? '';
}

export async function bacaSandi(): Promise<string> {
  if (!process.stdin.isTTY) return barisPertamaStdin();
  const pertama = await bacaTersembunyi('Kata sandi: ');
  const kedua = await bacaTersembunyi('Ulangi kata sandi: ');
  if (pertama !== kedua) throw new GalatAdmin('kedua kata sandi tidak sama');
  return pertama;
}
