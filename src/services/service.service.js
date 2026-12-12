import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';

const NO_STAGE_ERROR = () =>
  badRequest('VALIDATION_ERROR', 'Pilih minimal satu tahap pengerjaan', {
    fields: { needsWash: 'Pilih minimal satu: perlu cuci atau perlu setrika' },
  });

const IN_USE_ERROR = () =>
  conflict('SERVICE_IN_USE', 'Layanan ini sudah dipakai di nota. Nonaktifkan saja');

export async function listServices({ active, q }) {
  const where = {};
  if (active !== undefined) where.active = active;
  if (q) where.name = { contains: q, mode: 'insensitive' };

  const data = await prisma.service.findMany({
    where,
    orderBy: { id: 'asc' },
  });

  return { data };
}

export async function createService({ name, unit, price, needsWash, needsIron, needsPacking, active }) {
  if (!needsWash && !needsIron) throw NO_STAGE_ERROR();

  try {
    return await prisma.service.create({
      data: {
        name,
        unit,
        price,
        needsWash,
        needsIron,
        ...(needsPacking !== undefined ? { needsPacking } : {}),
        ...(active !== undefined ? { active } : {}),
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw conflict('DUPLICATE', 'Nama layanan sudah ada');
    }
    throw err;
  }
}

export async function updateService(id, patch) {
  const existing = await prisma.service.findUnique({ where: { id } });
  if (!existing) throw notFound('Layanan tidak ditemukan');

  const effectiveWash = patch.needsWash ?? existing.needsWash;
  const effectiveIron = patch.needsIron ?? existing.needsIron;
  if (!effectiveWash && !effectiveIron) throw NO_STAGE_ERROR();

  try {
    return await prisma.service.update({
      where: { id },
      data: patch,
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw conflict('DUPLICATE', 'Nama layanan sudah ada');
    }
    throw err;
  }
}

export async function deleteService(id) {
  const existing = await prisma.service.findUnique({ where: { id } });
  if (!existing) throw notFound('Layanan tidak ditemukan');

  const usedCount = await prisma.orderItem.count({ where: { serviceId: id } });
  if (usedCount > 0) throw IN_USE_ERROR();

  try {
    await prisma.service.delete({ where: { id } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
      throw IN_USE_ERROR();
    }
    throw err;
  }
}
