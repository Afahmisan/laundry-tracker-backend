import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { notFound } from '../lib/errors.js';

const USER_SELECT = {
  id: true,
  username: true,
  name: true,
  role: true,
  active: true,
  createdAt: true,
};

export async function listUsers() {
  const data = await prisma.user.findMany({
    orderBy: { id: 'asc' },
    select: USER_SELECT,
  });
  return { data };
}

export async function updateUserPassword(id, newPassword) {
  const existing = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw notFound('Pengguna tidak ditemukan');

  const passwordHash = await bcrypt.hash(newPassword, 10);
  const user = await prisma.user.update({
    where: { id },
    data: { passwordHash },
    select: USER_SELECT,
  });

  return { user };
}
