import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createStaffUser, deleteStaffUser, listUsers, updateUserPassword } from '../services/user.service.js';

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

const createStaffBodySchema = z.object({
  name: z
    .string({ error: 'Nama staf wajib diisi' })
    .trim()
    .min(2, 'Nama minimal 2 karakter')
    .max(100, 'Nama maksimal 100 karakter'),
  username: z
    .string({ error: 'Username wajib diisi' })
    .trim()
    .toLowerCase()
    .min(3, 'Username minimal 3 karakter')
    .max(32, 'Username maksimal 32 karakter')
    .regex(/^[a-z0-9._-]+$/, 'Username hanya boleh huruf kecil, angka, titik, garis bawah, atau strip'),
  password: z
    .string({ error: 'Password wajib diisi' })
    .min(8, 'Password minimal 8 karakter')
    .max(128, 'Password maksimal 128 karakter'),
});

router.get('/', async (req, res) => {
  const result = await listUsers();
  res.json(result);
});

router.post('/', validate({ body: createStaffBodySchema }), async (req, res) => {
  const result = await createStaffUser(req.body);
  res.status(201).json(result);
});

router.patch(
  '/:id/password',
  validate({ params: idParamsSchema, body: passwordBodySchema }),
  async (req, res) => {
    const result = await updateUserPassword(req.validParams.id, req.body.newPassword);
    res.json(result);
  },
);

router.delete('/:id', validate({ params: idParamsSchema }), async (req, res) => {
  await deleteStaffUser(req.validParams.id, req.user.id);
  res.status(204).end();
});

export default router;
