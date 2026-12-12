import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { conflict, notFound } from '../lib/errors.js';
import { normalizePhone } from '../lib/phone.js';

function phoneSearchTerms(q) {
  const terms = new Set([q]);
  const digits = q.replace(/\D/g, '');
  if (digits) {
    terms.add(digits);
    if (digits.startsWith('0') && digits.length >= 2) {
      terms.add(`62${digits.slice(1)}`);
    } else if (digits.startsWith('8')) {
      terms.add(`62${digits}`);
    }
  }
  return [...terms];
}

function phoneTakenError(existing) {
  return conflict('PHONE_TAKEN', `Nomor ini sudah terdaftar atas nama ${existing.name}`, {
    customer: existing,
  });
}

export async function listCustomers({ q, paymentType, page, pageSize }) {
  const andClauses = [];
  if (paymentType) andClauses.push({ paymentType });
  if (q) {
    const phoneOrs = phoneSearchTerms(q).map((term) => ({ phone: { contains: term } }));
    andClauses.push({
      OR: [{ name: { contains: q, mode: 'insensitive' } }, ...phoneOrs],
    });
  }

  const where = andClauses.length ? { AND: andClauses } : {};
  const skip = (page - 1) * pageSize;

  const [data, totalItems] = await Promise.all([
    prisma.customer.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
    }),
    prisma.customer.count({ where }),
  ]);

  return {
    data,
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / pageSize),
    },
  };
}

export async function createCustomer({ name, phone, address, paymentType }) {
  const normalizedPhone = normalizePhone(phone) ?? phone;
  const existing = await prisma.customer.findUnique({ where: { phone: normalizedPhone } });
  if (existing) throw phoneTakenError(existing);

  try {
    return await prisma.customer.create({
      data: {
        name,
        phone: normalizedPhone,
        address: address || null,
        paymentType: paymentType ?? 'LANGSUNG',
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const taken = await prisma.customer.findUnique({ where: { phone: normalizedPhone } });
      if (taken) throw phoneTakenError(taken);
    }
    throw err;
  }
}

export async function getCustomerById(id) {
  const [customer, orderCount, unpaidAgg, orders] = await Promise.all([
    prisma.customer.findUnique({ where: { id } }),
    prisma.order.count({ where: { customerId: id } }),
    prisma.order.aggregate({
      where: { customerId: id, paymentStatus: 'BELUM_LUNAS' },
      _sum: { total: true },
    }),
    prisma.order.findMany({
      where: { customerId: id },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        status: true,
        paymentStatus: true,
        handoverMethod: true,
        total: true,
        estimatedDoneAt: true,
        createdAt: true,
      },
    }),
  ]);

  if (!customer) throw notFound('Pelanggan tidak ditemukan');

  return {
    ...customer,
    orderCount,
    unpaidTotal: unpaidAgg._sum.total ?? 0,
    orders,
  };
}

export async function updateCustomer(id, patch) {
  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) throw notFound('Pelanggan tidak ditemukan');

  const data = {};
  if (patch.name !== undefined) data.name = patch.name;
  if (patch.address !== undefined) data.address = patch.address || null;
  if (patch.paymentType !== undefined) data.paymentType = patch.paymentType;

  if (patch.phone !== undefined) {
    const normalizedPhone = normalizePhone(patch.phone) ?? patch.phone;
    if (normalizedPhone !== existing.phone) {
      const other = await prisma.customer.findUnique({ where: { phone: normalizedPhone } });
      if (other && other.id !== id) throw phoneTakenError(other);
    }
    data.phone = normalizedPhone;
  }

  try {
    return await prisma.customer.update({ where: { id }, data });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002' && data.phone) {
      const other = await prisma.customer.findUnique({ where: { phone: data.phone } });
      if (other && other.id !== id) throw phoneTakenError(other);
    }
    throw err;
  }
}

export async function deleteCustomer(id) {
  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) throw notFound('Pelanggan tidak ditemukan');

  const [orderCount, paymentCount] = await Promise.all([
    prisma.order.count({ where: { customerId: id } }),
    prisma.payment.count({ where: { customerId: id } }),
  ]);

  if (orderCount > 0 || paymentCount > 0) {
    throw conflict('HAS_ORDERS', 'Pelanggan yang sudah memiliki nota tidak bisa dihapus');
  }

  try {
    await prisma.customer.delete({ where: { id } });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
      throw conflict('HAS_ORDERS', 'Pelanggan yang sudah memiliki nota tidak bisa dihapus');
    }
    throw err;
  }
}
