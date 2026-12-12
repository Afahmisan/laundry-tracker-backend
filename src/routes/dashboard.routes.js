import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { getDashboard } from '../services/dashboard.service.js';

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

const dashboardQuerySchema = z
  .object({
    dateFrom: ymdSchema,
    dateTo: ymdSchema,
  })
  .refine((q) => !q.dateFrom || !q.dateTo || q.dateFrom <= q.dateTo, {
    message: 'Tanggal awal tidak boleh melebihi tanggal akhir',
    path: ['dateFrom'],
  });

router.get('/', validate({ query: dashboardQuerySchema }), async (req, res) => {
  const result = await getDashboard(req.validQuery, req.user.role);
  res.json(result);
});

export default router;
