import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import { forbidden, unauthorized } from '../lib/errors.js';

export const AUTH_COOKIE = 'token';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '30d' });
}

export const authCookieOptions = () => ({
  httpOnly: true, // tidak bisa dibaca JavaScript di browser (aman dari XSS)
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: THIRTY_DAYS_MS,
  path: '/',
});

// 401 jika belum login. Akun dicek ke DB supaya akun nonaktif langsung kehilangan akses.
export async function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) throw unauthorized();

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw unauthorized('Sesi berakhir, silakan login lagi');
  }

  const user = await prisma.user.findUnique({
    where: { id: Number(payload.sub) },
    select: { id: true, name: true, username: true, role: true, active: true },
  });
  if (!user || !user.active) throw unauthorized();

  req.user = user;
  next();
}

// 403 jika peran tidak sesuai. Dipasang setelah requireAuth.
export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) throw forbidden();
  next();
};
