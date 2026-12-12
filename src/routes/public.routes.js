import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { getPublicOrderByToken } from '../services/public.service.js';

const router = Router();

const tokenParamsSchema = z.object({
  token: z
    .string({ error: 'Token tidak valid' })
    .trim()
    .min(1, 'Token wajib diisi')
    .max(64, 'Token tidak valid'),
});

router.get('/orders/:token', validate({ params: tokenParamsSchema }), async (req, res) => {
  const order = await getPublicOrderByToken(req.validParams.token);
  res.json(order);
});

export default router;
