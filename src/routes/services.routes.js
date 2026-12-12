import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createService,
  deleteService,
  listServices,
  updateService,
} from '../services/service.service.js';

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

const listQuerySchema = z.object({
  active: emptyToUndefined(
    z
      .enum(['true', 'false'], { error: 'Status aktif harus true atau false' })
      .transform((v) => v === 'true')
      .optional(),
  ),
  q: emptyToUndefined(z.string().trim().max(100).optional()),
});

const priceSchema = z
  .number({ error: 'Harga harus berupa angka rupiah' })
  .int('Harga harus berupa bilangan bulat rupiah')
  .min(1, 'Harga harus lebih dari 0')
  .max(100000000, 'Harga terlalu besar');

const createServiceSchema = z
  .object({
    name: z
      .string({ error: 'Nama layanan wajib diisi' })
      .trim()
      .min(1, 'Nama layanan wajib diisi')
      .max(100, 'Nama layanan maksimal 100 karakter'),
    unit: z.enum(['KG', 'PCS'], { error: 'Satuan harus KG atau PCS' }),
    price: priceSchema,
    needsWash: z.boolean({ error: 'Penanda perlu cuci wajib diisi' }),
    needsIron: z.boolean({ error: 'Penanda perlu setrika wajib diisi' }),
    needsPacking: z.boolean({ error: 'Penanda perlu packing tidak valid' }).optional(),
    active: z.boolean({ error: 'Status aktif tidak valid' }).optional(),
  })
  .refine((data) => data.needsWash || data.needsIron, {
    message: 'Pilih minimal satu: perlu cuci atau perlu setrika',
    path: ['needsWash'],
  });

const updateServiceSchema = z
  .object({
    name: z
      .string({ error: 'Nama layanan wajib diisi' })
      .trim()
      .min(1, 'Nama layanan wajib diisi')
      .max(100, 'Nama layanan maksimal 100 karakter')
      .optional(),
    unit: z.enum(['KG', 'PCS'], { error: 'Satuan harus KG atau PCS' }).optional(),
    price: priceSchema.optional(),
    needsWash: z.boolean({ error: 'Penanda perlu cuci tidak valid' }).optional(),
    needsIron: z.boolean({ error: 'Penanda perlu setrika tidak valid' }).optional(),
    needsPacking: z.boolean({ error: 'Penanda perlu packing tidak valid' }).optional(),
    active: z.boolean({ error: 'Status aktif tidak valid' }).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, {
    message: 'Minimal satu data harus dikirim untuk diubah',
  });

router.get('/', validate({ query: listQuerySchema }), async (req, res) => {
  const result = await listServices(req.validQuery);
  res.json(result);
});

router.post('/', requireRole('OWNER'), validate({ body: createServiceSchema }), async (req, res) => {
  const service = await createService(req.body);
  res.status(201).json(service);
});

router.patch(
  '/:id',
  requireRole('OWNER'),
  validate({ params: idParamsSchema, body: updateServiceSchema }),
  async (req, res) => {
    const service = await updateService(req.validParams.id, req.body);
    res.json(service);
  },
);

router.delete(
  '/:id',
  requireRole('OWNER'),
  validate({ params: idParamsSchema }),
  async (req, res) => {
    await deleteService(req.validParams.id);
    res.status(204).end();
  },
);

export default router;
