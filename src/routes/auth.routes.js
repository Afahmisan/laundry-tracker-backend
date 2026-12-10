import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { AUTH_COOKIE, authCookieOptions, requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).json({ error: { code: 'TOO_MANY_ATTEMPTS', message: 'Terlalu banyak percobaan, coba lagi 15 menit lagi' } }),
});

const loginSchema = z.object({
  username: z.string({ error: 'Username wajib diisi' }).trim().min(1, 'Username wajib diisi'),
  password: z.string({ error: 'Password wajib diisi' }).min(1, 'Password wajib diisi'),
});

const publicUser = ({ id, name, username, role }) => ({ id, name, username, role });

router.post('/login', loginLimiter, validate({ body: loginSchema }), async (req, res) => {
  const { username, password } = req.body;
  const user = await prisma.user.findUnique({ where: { username } });
  // Pesan sama untuk username atau password salah, supaya tidak bocor username mana yang ada.
  const ok = user && user.active && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) throw new AppError(401, 'INVALID_CREDENTIALS', 'Username atau password salah');

  res.cookie(AUTH_COOKIE, signToken(user), authCookieOptions());
  res.json({ user: publicUser(user) });
});

router.post('/logout', (req, res) => {
  const { maxAge, ...options } = authCookieOptions();
  res.clearCookie(AUTH_COOKIE, options);
  res.status(204).end();
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

export default router;
