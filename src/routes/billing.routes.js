import { Router } from 'express';
import { z } from 'zod';
import { periodOf } from '../lib/time.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { getCustomerBilling, listBilling } from '../services/billing.service.js';

const router = Router();
router.use(requireAuth, requireRole('OWNER'));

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

const periodSchema = emptyToUndefined(
  z
    .string()
    .trim()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Format periode harus YYYY-MM')
    .optional(),
).transform((v) => v ?? periodOf());

const listPeriodSchema = emptyToUndefined(
  z
    .string()
    .trim()
    .refine(
      (v) => v.toUpperCase() === 'ALL' || /^\d{4}-(0[1-9]|1[0-2])$/.test(v),
      'Format periode harus YYYY-MM atau ALL',
    )
    .transform((v) => (v.toUpperCase() === 'ALL' ? 'ALL' : v))
    .optional(),
).transform((v) => v ?? periodOf());

const listBillingQuerySchema = z.object({
  period: listPeriodSchema,
  overdue: emptyToUndefined(
    z
      .enum(['true', 'false'], { error: 'Filter lewat tempo harus true atau false' })
      .transform((v) => v === 'true')
      .optional(),
  ),
  q: emptyToUndefined(z.string().trim().max(100).optional()),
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
});

const customerBillingParamsSchema = z.object({ customerId: positiveIntId });
const customerBillingQuerySchema = z.object({ period: periodSchema });

router.get('/', validate({ query: listBillingQuerySchema }), async (req, res) => {
  const result = await listBilling(req.validQuery);
  res.json(result);
});

router.get(
  '/:customerId',
  validate({ params: customerBillingParamsSchema, query: customerBillingQuerySchema }),
  async (req, res) => {
    const result = await getCustomerBilling(req.validParams.customerId, req.validQuery.period);
    res.json(result);
  },
);

export default router;
