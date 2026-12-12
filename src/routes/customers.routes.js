import { Router } from 'express';
import { z } from 'zod';
import { normalizePhone } from '../lib/phone.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createCustomer,
  deleteCustomer,
  getCustomerById,
  listCustomers,
  updateCustomer,
} from '../services/customer.service.js';

const router = Router();
router.use(requireAuth);

const emptyToUndefined = (schema) =>
  z.preprocess(
    (v) => (v === undefined || (typeof v === 'string' && v.trim() === '') ? undefined : v),
    schema,
  );

const positiveIntId = z
  .string()
  .regex(/^\d+$/, 'ID tidak valid')
  .transform(Number)
  .refine((n) => Number.isSafeInteger(n) && n > 0 && n <= 2147483647, 'ID tidak valid');

const idParamsSchema = z.object({ id: positiveIntId });

const phoneSchema = z
  .string({ error: 'Nomor WA wajib diisi' })
  .trim()
  .min(1, 'Nomor WA wajib diisi')
  .transform((val, ctx) => {
    const normalized = normalizePhone(val);
    if (!normalized) {
      ctx.addIssue({
        code: 'custom',
        message: 'Nomor WA tidak valid (contoh: 081234567890)',
      });
      return z.NEVER;
    }
    return normalized;
  });

const addressSchema = z.preprocess(
  (v) => (v === undefined ? undefined : typeof v === 'string' ? v.trim() || null : v),
  z.string({ error: 'Alamat harus berupa teks' }).max(300, 'Alamat maksimal 300 karakter').nullable().optional(),
);

const listQuerySchema = z.object({
  q: emptyToUndefined(z.string().trim().max(100).optional()),
  paymentType: emptyToUndefined(
    z.enum(['LANGSUNG', 'BULANAN'], { error: 'Tipe bayar tidak valid' }).optional(),
  ),
  page: emptyToUndefined(
    z.coerce.number({ error: 'Halaman harus berupa angka' }).int('Halaman harus bilangan bulat').min(1, 'Halaman minimal 1').default(1),
  ),
  pageSize: emptyToUndefined(
    z.coerce
      .number({ error: 'Jumlah per halaman harus berupa angka' })
      .int('Jumlah per halaman harus bilangan bulat')
      .min(1, 'Jumlah per halaman minimal 1')
      .max(50, 'Maksimal 50 data per halaman')
      .default(10),
  ),
});

const createCustomerSchema = z.object({
  name: z
    .string({ error: 'Nama pelanggan wajib diisi' })
    .trim()
    .min(1, 'Nama pelanggan wajib diisi')
    .max(100, 'Nama maksimal 100 karakter'),
  phone: phoneSchema,
  address: addressSchema,
  paymentType: z.enum(['LANGSUNG', 'BULANAN'], { error: 'Tipe bayar tidak valid' }).optional(),
});

const updateCustomerSchema = z
  .object({
    name: z
      .string({ error: 'Nama pelanggan wajib diisi' })
      .trim()
      .min(1, 'Nama pelanggan wajib diisi')
      .max(100, 'Nama maksimal 100 karakter')
      .optional(),
    phone: phoneSchema.optional(),
    address: addressSchema,
    paymentType: z.enum(['LANGSUNG', 'BULANAN'], { error: 'Tipe bayar tidak valid' }).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, {
    message: 'Minimal satu data harus dikirim untuk diubah',
  });

router.get('/', validate({ query: listQuerySchema }), async (req, res) => {
  const result = await listCustomers(req.validQuery);
  res.json(result);
});

router.post('/', validate({ body: createCustomerSchema }), async (req, res) => {
  const customer = await createCustomer(req.body);
  res.status(201).json(customer);
});

router.get('/:id', validate({ params: idParamsSchema }), async (req, res) => {
  const customer = await getCustomerById(req.validParams.id);
  res.json(customer);
});

router.patch(
  '/:id',
  validate({ params: idParamsSchema, body: updateCustomerSchema }),
  async (req, res) => {
    const customer = await updateCustomer(req.validParams.id, req.body);
    res.json(customer);
  },
);

router.delete(
  '/:id',
  requireRole('OWNER'),
  validate({ params: idParamsSchema }),
  async (req, res) => {
    await deleteCustomer(req.validParams.id);
    res.status(204).end();
  },
);

export default router;
