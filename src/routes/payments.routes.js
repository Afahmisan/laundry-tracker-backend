import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createMonthlyPayment, listPayments } from '../services/payment.service.js';

const router = Router();

router.use(requireAuth, requireRole('OWNER'));

const emptyToUndefined = (schema) =>
  z.preprocess(
    (v) => (v === undefined || (typeof v === 'string' && v.trim() === '') ? undefined : v),
    schema,
  );

const ymd = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
  .refine((v) => {
    const [y, m, d] = v.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, 'Tanggal tidak valid');

const listPaymentsQuerySchema = z
  .object({
    dateFrom: emptyToUndefined(ymd.optional()),
    dateTo: emptyToUndefined(ymd.optional()),
    page: emptyToUndefined(
      z.coerce.number({ error: 'Halaman harus berupa angka' }).int().min(1).default(1),
    ),
    pageSize: emptyToUndefined(
      z.coerce.number({ error: 'Jumlah per halaman harus berupa angka' }).int().min(1).max(50).default(10),
    ),
  })
  .refine((q) => !q.dateFrom || !q.dateTo || q.dateFrom <= q.dateTo, {
    message: 'Tanggal awal tidak boleh setelah tanggal akhir',
    path: ['dateTo'],
  });

const createPaymentSchema = z.object({
  customerId: z.number({ error: 'Pelanggan wajib diisi' }).int().positive('Pelanggan tidak valid'),
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Format periode harus YYYY-MM'),
  orderIds: z
    .array(z.number().int().positive(), { error: 'Pilih nota yang dilunasi' })
    .min(1, 'Pilih minimal satu nota')
    .max(500, 'Terlalu banyak nota')
    .refine((ids) => new Set(ids).size === ids.length, 'Ada nota yang terpilih dua kali'),
});

router.get('/', validate({ query: listPaymentsQuerySchema }), async (req, res) => {
  res.json(await listPayments(req.validQuery));
});

router.post('/', validate({ body: createPaymentSchema }), async (req, res) => {
  res.status(201).json(await createMonthlyPayment(req.body, req.user));
});

export default router;
