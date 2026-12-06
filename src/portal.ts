// Menyajikan halaman portal admin (hasil `vite build` di dist/portal) di /admin/.
// Semua berkas dibaca ke memori sekali saat start (ukurannya ratusan KB), jadi hanya berkas yang
// memang ada di hasil build yang bisa diminta: tidak ada jalur dari URL ke sistem berkas.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

const JENIS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
};

// Halaman admin tidak memuat apa pun dari luar dan tidak boleh dibingkai situs lain.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
].join('; ');

interface Berkas {
  isi: Buffer;
  jenis: string;
  cache: string;
}

function kumpulkan(akar: string, dir = akar, hasil = new Map<string, Berkas>()): Map<string, Berkas> {
  for (const nama of readdirSync(dir)) {
    const jalur = join(dir, nama);
    if (statSync(jalur).isDirectory()) {
      kumpulkan(akar, jalur, hasil);
      continue;
    }
    const jenis = JENIS[extname(nama).toLowerCase()];
    if (!jenis) continue;
    const url = relative(akar, jalur).split(sep).join('/');
    // Berkas di assets/ bernama dengan hash isinya, jadi aman disimpan lama di browser.
    const cache = url.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    hasil.set(url, { isi: readFileSync(jalur), jenis, cache });
  }
  return hasil;
}

/** Mengembalikan false bila folder hasil build tidak ada (mis. saat uji API saja). */
export function rutePortal(app: FastifyInstance, dirPortal: string): boolean {
  if (!existsSync(join(dirPortal, 'index.html'))) return false;
  const berkas = kumpulkan(dirPortal);
  const indeks = berkas.get('index.html')!;

  const kirim = (reply: FastifyReply, b: Berkas) =>
    reply
      .header('Content-Type', b.jenis)
      .header('Cache-Control', b.cache)
      .header('Content-Security-Policy', CSP)
      .header('X-Frame-Options', 'DENY')
      .header('Referrer-Policy', 'no-referrer')
      .header('X-Robots-Tag', 'noindex, nofollow')
      .send(b.isi);

  const tangani = async (req: FastifyRequest<{ Params: { '*'?: string } }>, reply: FastifyReply) => {
    const jalur = req.params['*'] ?? '';
    const b = berkas.get(jalur);
    if (b) return kirim(reply, b);
    // Alamat seperti berkas yang tidak ada: 404. Selain itu halaman portal (rute Vue di browser).
    if (/\.[a-z0-9]+$/i.test(jalur)) return reply.callNotFound();
    return kirim(reply, indeks);
  };

  app.get('/admin', tangani);
  app.get('/admin/*', tangani);
  return true;
}
