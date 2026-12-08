import type { FastifyReply } from 'fastify';

/**
 * Bentuk galat yang sama di semua endpoint: { galat: kode-mesin, pesan: teks untuk manusia }, dan
 * `kolom` bila galatnya milik satu kolom isian (sama dengan galat validasi skema di app.ts).
 */
export function kirimGalat(reply: FastifyReply, status: number, galat: string, pesan: string, kolom?: string) {
  return reply.code(status).send(kolom ? { galat, pesan, kolom } : { galat, pesan });
}

/** Batas tulis per acara tercapai: coba lagi setelah beberapa menit. */
export function kirimTerlaluBanyak(reply: FastifyReply, pesan: string) {
  reply.header('Retry-After', '600');
  return kirimGalat(reply, 429, 'terlalu_banyak', pesan);
}
