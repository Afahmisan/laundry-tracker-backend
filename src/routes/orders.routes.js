import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  advanceOrder,
  createOrder,
  deleteOrder,
  getOrder,
  handoverOrder,
  listOrders,
  updateOrder,
} from '../services/order.service.js';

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
        .enum(['DITERIMA', 'DICUCI', 'DISETRIKA', 'DIKEMAS', 'SELESAI', 'DIAMBIL', 'DIANTAR'], {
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
      z.enum(['WASH', 'IRON', 'PACK', 'FINISH', 'DELIVER', 'PICKUP'], { error: 'Antrean tidak valid' }).optional(),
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

const positiveIntId = z
  .string()
  .regex(/^\d+$/, 'ID tidak valid')
  .transform(Number)
  .refine((n) => Number.isSafeInteger(n) && n > 0 && n <= 2147483647, 'ID tidak valid');

const idParamsSchema = z.object({ id: positiveIntId });

const handoverMethodSchema = z.enum(['AMBIL', 'ANTAR'], { error: 'Metode serah tidak valid' });

// quantity: Decimal(6,2) di DB → maks 9999.99, dua angka di belakang koma.
const itemsSchema = z
  .array(
    z.object({
      serviceId: z
        .number({ error: 'Pilih layanan' })
        .int('Layanan tidak valid')
        .positive('Layanan tidak valid'),
      quantity: z
        .number({ error: 'Jumlah harus berupa angka' })
        .positive('Jumlah harus lebih dari 0')
        .max(9999.99, 'Jumlah terlalu besar')
        .refine((q) => Math.abs(q * 100 - Math.round(q * 100)) < 1e-6, 'Maksimal dua angka desimal'),
    }),
    { error: 'Item nota tidak valid' },
  )
  .min(1, 'Tambahkan minimal satu item')
  .max(20, 'Maksimal 20 item per nota')
  .refine(
    (items) => new Set(items.map((i) => i.serviceId)).size === items.length,
    'Layanan yang sama tidak boleh dipilih dua kali',
  );

const createOrderSchema = z.object({
  customerId: z.number({ error: 'Pilih pelanggan' }).int().positive('Pilih pelanggan'),
  handoverMethod: handoverMethodSchema,
  items: itemsSchema,
});

const updateOrderSchema = z
  .object({
    handoverMethod: handoverMethodSchema.optional(),
    items: itemsSchema.optional(),
  })
  .refine((b) => b.handoverMethod || b.items, 'Tidak ada perubahan yang dikirim');

const advanceSchema = z.object({
  fromStatus: z.enum(['DITERIMA', 'DICUCI', 'DISETRIKA', 'DIKEMAS', 'SELESAI', 'DIAMBIL', 'DIANTAR'], {
    error: 'Status asal wajib dikirim',
  }),
  // Kunci bagian (parts[].key). Wajib untuk nota yang punya lebih dari satu bagian.
  part: z.string().max(100).optional(),
});

router.get('/', validate({ query: listOrdersQuerySchema }), async (req, res) => {
  const result = await listOrders(req.validQuery, req.user.role);
  res.json(result);
});

router.post('/', validate({ body: createOrderSchema }), async (req, res) => {
  const order = await createOrder(req.body, req.user);
  res.status(201).json(order);
});

router.get('/:id', validate({ params: idParamsSchema }), async (req, res) => {
  res.json(await getOrder(req.validParams.id, req.user.role));
});

router.patch(
  '/:id',
  validate({ params: idParamsSchema, body: updateOrderSchema }),
  async (req, res) => {
    res.json(await updateOrder(req.validParams.id, req.body, req.user));
  },
);

router.delete(
  '/:id',
  requireRole('OWNER'),
  validate({ params: idParamsSchema }),
  async (req, res) => {
    await deleteOrder(req.validParams.id, req.user);
    res.status(204).end();
  },
);

router.post(
  '/:id/advance',
  validate({ params: idParamsSchema, body: advanceSchema }),
  async (req, res) => {
    res.json(await advanceOrder(req.validParams.id, req.body, req.user));
  },
);

router.post('/:id/handover', validate({ params: idParamsSchema }), async (req, res) => {
  res.json(await handoverOrder(req.validParams.id, req.user));
});

export default router;
