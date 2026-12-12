import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listOrders } from '../services/order.service.js';

const router = Router();
router.use(requireAuth);

const emptyToUndefined = (schema) =>
  z.preprocess(
    (v) => (v === undefined || (typeof v === 'string' && v.trim() === '') ? undefined : v),
    schema,
  );

function isValidYMD(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

const ymdSchema = emptyToUndefined(
  z
    .string()
    .trim()
    .refine(isValidYMD, 'Format tanggal harus YYYY-MM-DD dan valid')
    .optional(),
);

const listOrdersQuerySchema = z
  .object({
    q: emptyToUndefined(z.string().trim().max(100).optional()),
    status: emptyToUndefined(
      z
        .enum(['DITERIMA', 'DICUCI', 'DISETRIKA', 'SELESAI', 'DIAMBIL', 'DIANTAR'], {
          error: 'Status nota tidak valid',
        })
        .optional(),
    ),
    paymentStatus: emptyToUndefined(
      z.enum(['BELUM_LUNAS', 'LUNAS'], { error: 'Status pembayaran tidak valid' }).optional(),
    ),
    handoverMethod: emptyToUndefined(
      z.enum(['AMBIL', 'ANTAR'], { error: 'Metode serah tidak valid' }).optional(),
    ),
    paymentType: emptyToUndefined(
      z.enum(['LANGSUNG', 'BULANAN'], { error: 'Tipe bayar tidak valid' }).optional(),
    ),
    queue: emptyToUndefined(
      z.enum(['WASH', 'IRON', 'DELIVER', 'PICKUP'], { error: 'Antrean tidak valid' }).optional(),
    ),
    dateFrom: ymdSchema,
    dateTo: ymdSchema,
    sortBy: emptyToUndefined(
      z
        .enum(['createdAt', 'estimatedDoneAt', 'total'], { error: 'Kolom urut tidak valid' })
        .default('createdAt'),
    ),
    sortOrder: emptyToUndefined(
      z.enum(['asc', 'desc'], { error: 'Arah urutan harus asc atau desc' }).default('desc'),
    ),
    page: emptyToUndefined(
      z.coerce
        .number({ error: 'Halaman harus berupa angka' })
        .int('Halaman harus bilangan bulat')
        .min(1, 'Halaman minimal 1')
        .default(1),
    ),
    pageSize: emptyToUndefined(
      z.coerce
        .number({ error: 'Jumlah per halaman harus berupa angka' })
        .int('Jumlah per halaman harus bilangan bulat')
        .min(1, 'Jumlah per halaman minimal 1')
        .max(50, 'Maksimal 50 data per halaman')
        .default(10),
    ),
  })
  .refine((q) => !q.dateFrom || !q.dateTo || q.dateFrom <= q.dateTo, {
    message: 'Tanggal awal tidak boleh melebihi tanggal akhir',
    path: ['dateFrom'],
  });

router.get('/', validate({ query: listOrdersQuerySchema }), async (req, res) => {
  const result = await listOrders(req.validQuery, req.user.role);
  res.json(result);
});

export default router;
