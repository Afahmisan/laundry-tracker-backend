import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { conflict, forbidden, notFound } from '../lib/errors.js';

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

export async function createStaffUser({ name, username, password }) {
  const normalizedUsername = username.trim().toLowerCase();
  const existing = await prisma.user.findUnique({
    where: { username: normalizedUsername },
    select: { id: true },
  });
  if (existing) {
    throw conflict('USERNAME_TAKEN', 'Username sudah dipakai akun lain', {
      fields: { username: 'Gunakan username lain.' },
    });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  try {
    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        username: normalizedUsername,
        passwordHash,
        role: 'STAFF',
        active: true,
      },
      select: USER_SELECT,
    });
    return { user };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw conflict('USERNAME_TAKEN', 'Username sudah dipakai akun lain', {
        fields: { username: 'Gunakan username lain.' },
      });
    }
    throw err;
  }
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

export async function deleteStaffUser(id, actorId) {
  const existing = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true, username: true },
  });
  if (!existing) throw notFound('Pengguna tidak ditemukan');
  if (existing.role === 'OWNER' || existing.id === actorId) {
    throw forbidden('Akun pemilik tidak bisa dihapus');
  }

  const [orderCount, paymentCount, logCount] = await Promise.all([
    prisma.order.count({ where: { createdById: id } }),
    prisma.payment.count({ where: { receivedById: id } }),
    prisma.orderLog.count({ where: { userId: id } }),
  ]);
  if (orderCount > 0 || paymentCount > 0 || logCount > 0) {
    throw conflict(
      'USER_IN_USE',
      'Akun staf ini sudah memiliki riwayat nota atau pembayaran sehingga tidak bisa dihapus.',
    );
  }

  try {
    await prisma.user.delete({ where: { id } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
      throw conflict(
        'USER_IN_USE',
        'Akun staf ini sudah memiliki riwayat nota atau pembayaran sehingga tidak bisa dihapus.',
      );
    }
    throw err;
  }
}
