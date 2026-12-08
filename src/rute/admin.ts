// API portal admin di /api/admin/. Semua rute selain /masuk dan /keluar butuh sesi login.
//
// Pertahanan CSRF berlapis: cookie sesi SameSite=Strict dan HttpOnly, badan permintaan wajib JSON,
// dan setiap permintaan tulis wajib membawa header Origin yang diizinkan (permintaan tamu ke
// /api/acara boleh tanpa Origin; permintaan admin tidak).
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { POLA_SLUG } from '../acara.js';
import {
  AcaraTidakAda,
  aturTampilUcapan,
  buatAcara,
  daftarAcara,
  daftarRsvpAdmin,
  daftarUcapanAdmin,
  eksporRsvpCsv,
  GalatAdmin,
  hapusAcara,
  hapusRsvp,
  ringkasanAcara,
  SlugDipakai,
} from '../admin.js';
import { akhiriSesi, cariSesi, gantiSandi, masuk, SESI_MAKS_HARI, type Admin } from '../akun-admin.js';
import { kirimGalat } from '../galat.js';

declare module 'fastify' {
  interface FastifyRequest {
    admin: Admin | null;
    tokenSesi: string | null;
  }
}

interface Opsi {
  pool: pg.Pool;
  /** Origin yang boleh mengirim permintaan tulis; kosong = bebas (hanya di luar production). */
  asalDiizinkan: string[];
  /** Cookie diberi atribut Secure (production, lewat HTTPS). */
  cookieAman: boolean;
  /** Origin tidak diperiksa (pengembangan lokal tanpa ASAL_DIIZINKAN). */
  asalBebas: boolean;
}

const NAMA_COOKIE = 'mengundang_admin';
const JALUR_COOKIE = '/api/admin';
const POLA_TOKEN = /^[A-Za-z0-9_-]{43}$/;
const METODE_TULIS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function bacaToken(req: FastifyRequest): string | null {
  for (const bagian of (req.headers.cookie ?? '').split(';')) {
    const [nama, ...isi] = bagian.trim().split('=');
    if (nama !== NAMA_COOKIE) continue;
    const token = isi.join('=');
    return POLA_TOKEN.test(token) ? token : null;
  }
  return null;
}

function cookieSesi(nilai: string, umurDetik: number, aman: boolean): string {
  return [
    `${NAMA_COOKIE}=${nilai}`,
    `Path=${JALUR_COOKIE}`,
    `Max-Age=${umurDetik}`,
    'HttpOnly',
    'SameSite=Strict',
    ...(aman ? ['Secure'] : []),
  ].join('; ');
}

/** "slug sudah dipakai" → "Slug sudah dipakai." */
function kalimat(pesan: string): string {
  const awal = pesan.charAt(0).toUpperCase() + pesan.slice(1);
  return /[.!?]$/.test(awal) ? awal : `${awal}.`;
}

const ID_MAKS = Number.MAX_SAFE_INTEGER;

const slugParams = {
  type: 'object',
  required: ['slug'],
  properties: { slug: { type: 'string', pattern: POLA_SLUG } },
} as const;

const idParams = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'integer', minimum: 1, maximum: ID_MAKS } },
} as const;

const adminSchema = {
  type: 'object',
  required: ['email', 'nama'],
  properties: { email: { type: 'string' }, nama: { type: 'string' } },
} as const;

const acaraSchema = {
  type: 'object',
  required: ['slug', 'nama', 'tanggal_acara', 'batas_rsvp', 'zona', 'rsvp', 'hadir_orang', 'tidak', 'ragu', 'ucapan'],
  properties: {
    slug: { type: 'string' },
    nama: { type: 'string' },
    tanggal_acara: { type: 'string' },
    batas_rsvp: { type: ['string', 'null'], format: 'date-time' },
    zona: { type: 'string' },
    rsvp: { type: 'integer' },
    hadir_orang: { type: 'integer' },
    tidak: { type: 'integer' },
    ragu: { type: 'integer' },
    ucapan: { type: 'integer' },
  },
} as const;

const rsvpSchema = {
  type: 'object',
  required: ['id', 'nama', 'kehadiran', 'jumlah', 'telepon', 'pesan', 'dibuat', 'diperbarui'],
  properties: {
    id: { type: 'integer' },
    nama: { type: 'string' },
    kehadiran: { type: 'string' },
    jumlah: { type: ['integer', 'null'] },
    telepon: { type: ['string', 'null'] },
    pesan: { type: ['string', 'null'] },
    dibuat: { type: 'string', format: 'date-time' },
    diperbarui: { type: 'string', format: 'date-time' },
  },
} as const;

const ucapanSchema = {
  type: 'object',
  required: ['id', 'nama', 'pesan', 'tampil', 'dibuat'],
  properties: {
    id: { type: 'integer' },
    nama: { type: 'string' },
    pesan: { type: 'string' },
    tampil: { type: 'boolean' },
    dibuat: { type: 'string', format: 'date-time' },
  },
} as const;

const POLA_ZONA = '^[A-Za-z_]+(/[A-Za-z0-9_+-]+){0,2}$';

export async function ruteAdmin(app: FastifyInstance, { pool, asalDiizinkan, cookieAman, asalBebas }: Opsi) {
  app.decorateRequest('admin', null);
  app.decorateRequest('tokenSesi', null);

  const hapusCookie = cookieSesi('', 0, cookieAman);

  app.addHook('onRequest', async (req, reply) => {
    if (!METODE_TULIS.has(req.method) || asalBebas) return;
    const origin = req.headers.origin;
    if (!origin || !asalDiizinkan.includes(origin)) {
      return kirimGalat(reply, 403, 'asal_ditolak', 'Permintaan dari situs ini tidak diizinkan.');
    }
  });

  app.setErrorHandler((err: FastifyError, _req, reply) => {
    if (err instanceof AcaraTidakAda) return kirimGalat(reply, 404, 'acara_tidak_ditemukan', 'Acara tidak ditemukan.');
    // Portal menyebut slug "kode acara".
    if (err instanceof SlugDipakai) {
      return kirimGalat(reply, 400, 'tidak_valid', `Kode acara "${err.slug}" sudah dipakai acara lain.`, 'slug');
    }
    if (err instanceof GalatAdmin) return kirimGalat(reply, 400, 'tidak_valid', kalimat(err.message));
    throw err;
  });

  app.post<{ Body: { email: string; sandi: string } }>(
    '/masuk',
    {
      schema: {
        body: {
          type: 'object',
          required: ['email', 'sandi'],
          properties: {
            email: { type: 'string', minLength: 1, maxLength: 254 },
            sandi: { type: 'string', minLength: 1, maxLength: 200 },
          },
        },
        response: { 200: { type: 'object', required: ['admin'], properties: { admin: adminSchema } } },
      },
    },
    async (req, reply) => {
      const lama = bacaToken(req);
      if (lama) await akhiriSesi(pool, lama);
      const hasil = await masuk(pool, req.body.email, req.body.sandi);
      if (hasil.ok) {
        reply.header('Set-Cookie', cookieSesi(hasil.token, SESI_MAKS_HARI * 24 * 60 * 60, cookieAman));
        return { admin: hasil.admin };
      }
      if (hasil.alasan === 'terkunci') {
        const detik = Math.max(1, Math.ceil((hasil.sampai.getTime() - Date.now()) / 1000));
        reply.header('Retry-After', String(detik));
        return kirimGalat(
          reply,
          429,
          'akun_terkunci',
          `Terlalu banyak percobaan masuk. Coba lagi dalam ${Math.ceil(detik / 60)} menit.`,
        );
      }
      return kirimGalat(reply, 401, 'masuk_gagal', 'Email atau kata sandi salah.');
    },
  );

  app.post('/keluar', async (req, reply) => {
    const token = bacaToken(req);
    if (token) await akhiriSesi(pool, token);
    reply.header('Set-Cookie', hapusCookie);
    return reply.code(204).send();
  });

  // Semua rute di bawah ini butuh sesi.
  app.register(async (api) => {
    api.addHook('onRequest', async (req, reply) => {
      const token = bacaToken(req);
      const admin = token ? await cariSesi(pool, token) : null;
      if (!admin) {
        if (req.headers.cookie?.includes(`${NAMA_COOKIE}=`)) reply.header('Set-Cookie', hapusCookie);
        return kirimGalat(reply, 401, 'belum_masuk', 'Sesi Anda sudah berakhir. Silakan masuk lagi.');
      }
      req.admin = admin;
      req.tokenSesi = token;
    });

    const admin = (req: FastifyRequest): Admin => req.admin!;

    api.get('/saya', { schema: { response: { 200: { type: 'object', properties: { admin: adminSchema } } } } }, async (req) => ({
      admin: admin(req),
    }));

    api.put<{ Body: { sandi_lama: string; sandi_baru: string } }>(
      '/sandi',
      {
        schema: {
          body: {
            type: 'object',
            required: ['sandi_lama', 'sandi_baru'],
            properties: {
              sandi_lama: { type: 'string', minLength: 1, maxLength: 200 },
              sandi_baru: { type: 'string', minLength: 1, maxLength: 200 },
            },
          },
        },
      },
      async (req, reply) => {
        const salah = await gantiSandi(pool, admin(req).id, req.tokenSesi!, req.body.sandi_lama, req.body.sandi_baru);
        if (salah) return kirimGalat(reply, 400, 'tidak_valid', salah);
        return reply.code(204).send();
      },
    );

    api.get('/acara', { schema: { response: { 200: { type: 'object', properties: { acara: { type: 'array', items: acaraSchema } } } } } }, async () => ({
      acara: await daftarAcara(pool),
    }));

    api.post<{ Body: { slug: string; nama: string; tanggal: string; batas_rsvp?: string; zona: string } }>(
      '/acara',
      {
        schema: {
          body: {
            type: 'object',
            required: ['slug', 'nama', 'tanggal', 'zona'],
            properties: {
              slug: { type: 'string', maxLength: 50 },
              nama: { type: 'string', maxLength: 120 },
              tanggal: { type: 'string', maxLength: 10 },
              batas_rsvp: { type: 'string', maxLength: 10 },
              zona: { type: 'string', pattern: POLA_ZONA, maxLength: 64 },
            },
          },
          response: {
            201: {
              type: 'object',
              required: ['acara', 'tag'],
              properties: { acara: acaraSchema, tag: { type: 'string' } },
            },
          },
        },
      },
      async (req, reply) => {
        const { slug, nama, tanggal, batas_rsvp, zona } = req.body;
        const dibuat = await buatAcara(pool, { slug, nama, tanggal, batasRsvp: batas_rsvp || undefined, zona });
        req.log.info({ admin: admin(req).email, acara: dibuat.slug }, 'acara dibuat dari portal');
        return reply.code(201).send({
          acara: await ringkasanAcara(pool, dibuat.slug),
          tag: `<meta name="acara" content="${dibuat.slug}">`,
        });
      },
    );

    api.get<{ Params: { slug: string } }>(
      '/acara/:slug',
      { schema: { params: slugParams, response: { 200: { type: 'object', properties: { acara: acaraSchema } } } } },
      async (req) => ({ acara: await ringkasanAcara(pool, req.params.slug) }),
    );

    api.delete<{ Params: { slug: string }; Body: { konfirmasi: string } }>(
      '/acara/:slug',
      {
        schema: {
          params: slugParams,
          body: {
            type: 'object',
            required: ['konfirmasi'],
            properties: { konfirmasi: { type: 'string', maxLength: 50 } },
          },
        },
      },
      async (req, reply) => {
        const { slug } = req.params;
        if (req.body.konfirmasi !== slug) {
          return kirimGalat(reply, 400, 'tidak_valid', 'Ketik slug acara persis untuk menghapusnya.');
        }
        const hasil = await hapusAcara(pool, slug, req.body.konfirmasi);
        req.log.info({ admin: admin(req).email, acara: slug, ...hasil }, 'acara dihapus dari portal');
        return hasil;
      },
    );

    api.get<{ Params: { slug: string } }>(
      '/acara/:slug/rsvp',
      { schema: { params: slugParams, response: { 200: { type: 'object', properties: { rsvp: { type: 'array', items: rsvpSchema } } } } } },
      async (req) => ({ rsvp: await daftarRsvpAdmin(pool, req.params.slug) }),
    );

    api.get<{ Params: { slug: string }; Querystring: { zona: string } }>(
      '/acara/:slug/rsvp.csv',
      {
        schema: {
          params: slugParams,
          querystring: {
            type: 'object',
            properties: { zona: { type: 'string', pattern: POLA_ZONA, maxLength: 64, default: 'Asia/Jakarta' } },
          },
        },
      },
      async (req, reply: FastifyReply) => {
        const csv = await eksporRsvpCsv(pool, req.params.slug, req.query.zona);
        req.log.info({ admin: admin(req).email, acara: req.params.slug }, 'RSVP diekspor dari portal');
        return reply
          .header('Content-Type', 'text/csv; charset=utf-8')
          .header('Content-Disposition', `attachment; filename="rsvp-${req.params.slug}.csv"`)
          .send(csv);
      },
    );

    api.delete<{ Params: { id: number } }>('/rsvp/:id', { schema: { params: idParams } }, async (req, reply) => {
      if (!(await hapusRsvp(pool, req.params.id))) return kirimGalat(reply, 404, 'tidak_ditemukan', 'RSVP tidak ditemukan.');
      req.log.info({ admin: admin(req).email, rsvp: req.params.id }, 'RSVP dihapus dari portal');
      return reply.code(204).send();
    });

    api.get<{ Params: { slug: string } }>(
      '/acara/:slug/ucapan',
      { schema: { params: slugParams, response: { 200: { type: 'object', properties: { ucapan: { type: 'array', items: ucapanSchema } } } } } },
      async (req) => ({ ucapan: await daftarUcapanAdmin(pool, req.params.slug) }),
    );

    api.patch<{ Params: { id: number }; Body: { tampil: boolean } }>(
      '/ucapan/:id',
      {
        schema: {
          params: idParams,
          body: { type: 'object', required: ['tampil'], properties: { tampil: { type: 'boolean' } } },
        },
      },
      async (req, reply) => {
        if (!(await aturTampilUcapan(pool, req.params.id, req.body.tampil))) {
          return kirimGalat(reply, 404, 'tidak_ditemukan', 'Ucapan tidak ditemukan.');
        }
        return reply.code(204).send();
      },
    );
  });
}
