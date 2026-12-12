import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listUsers, updateUserPassword } from '../services/user.service.js';

const router = Router();
router.use(requireAuth, requireRole('OWNER'));

const positiveIntId = z
  .string()
  .regex(/^\d+$/, 'ID tidak valid')
  .transform(Number)
  .refine((n) => Number.isSafeInteger(n) && n > 0 && n <= 2147483647, 'ID tidak valid');

const idParamsSchema = z.object({ id: positiveIntId });

const passwordBodySchema = z.object({
  newPassword: z
    .string({ error: 'Password baru wajib diisi' })
    .min(8, 'Password baru minimal 8 karakter')
    .max(128, 'Password maksimal 128 karakter'),
});

router.get('/', async (req, res) => {
  const result = await listUsers();
  res.json(result);
});

router.patch(
  '/:id/password',
  validate({ params: idParamsSchema, body: passwordBodySchema }),
  async (req, res) => {
    const result = await updateUserPassword(req.validParams.id, req.body.newPassword);
    res.json(result);
  },
);

export default router;
