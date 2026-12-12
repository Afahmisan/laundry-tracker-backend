import { prisma } from '../lib/prisma.js';
import { conflict, notFound } from '../lib/errors.js';
import { isFinal } from '../domain/order-flow.js';
import { startOfYMDWIB } from '../lib/time.js';
import { billingPeriodInfo } from './billing.service.js';

// BR-07 (docs/04 §5.3). Jumlah dihitung dari total tersimpan, bukan dari client.
// Payment dibuat sebelum update bersyarat: jika ada nota yang baru saja dilunasi
// orang lain, update gagal dan Payment ikut di-rollback.
export async function createMonthlyPayment({ customerId, period, orderIds }, user) {
  return prisma.$transaction(async (tx) => {
    const customer = await tx.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw notFound('Pelanggan tidak ditemukan');
    if (customer.paymentType !== 'BULANAN') {
      throw conflict('NOT_MONTHLY', 'Pelanggan ini tidak memakai tagihan bulanan');
    }

    const { start, end } = billingPeriodInfo(period);
    const orders = await tx.order.findMany({ where: { id: { in: orderIds } } });
    const byId = new Map(orders.map((o) => [o.id, o]));
    const invalid = orderIds.filter((oid) => {
      const o = byId.get(oid);
      return (
        !o ||
        o.customerId !== customerId ||
        !isFinal(o.status) ||
        o.paymentStatus !== 'BELUM_LUNAS' ||
        o.createdAt < start ||
        o.createdAt >= end
      );
    });
    if (invalid.length) {
      throw conflict('INVALID_ORDERS', 'Ada nota yang tidak bisa dilunasi', { orderIds: invalid });
    }

    const amount = orders.reduce((sum, o) => sum + o.total, 0);
    const payment = await tx.payment.create({
      data: { customerId, kind: 'TAGIHAN_BULANAN', amount, period, receivedById: user.id },
    });

    const { count } = await tx.order.updateMany({
      where: { id: { in: orderIds }, paymentStatus: 'BELUM_LUNAS' },
      data: { paymentStatus: 'LUNAS', paymentId: payment.id },
    });
    if (count !== orderIds.length) {
      throw conflict('ALREADY_PAID', 'Sebagian nota baru saja dilunasi');
    }

    await tx.orderLog.createMany({
      data: orderIds.map((oid) => ({
        orderId: oid,
        orderRef: oid,
        userId: user.id,
        action: 'DILUNASI',
        detail: `Tagihan ${period}, pembayaran #${payment.id}`,
      })),
    });

    const paidOrders = await tx.order.findMany({
      where: { id: { in: orderIds } },
      select: { id: true, total: true, status: true, paymentStatus: true },
      orderBy: { id: 'asc' },
    });
    return { payment, orders: paidOrders };
  });
}

// Riwayat uang masuk, terbaru dulu.
export async function listPayments({ dateFrom, dateTo, page, pageSize }) {
  const createdAt = {};
  if (dateFrom) createdAt.gte = startOfYMDWIB(dateFrom);
  if (dateTo) createdAt.lt = startOfYMDWIB(dateTo, 1);
  const where = dateFrom || dateTo ? { createdAt } : {};

  const [rows, totalItems] = await Promise.all([
    prisma.payment.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        customer: { select: { id: true, name: true, paymentType: true } },
        receivedBy: { select: { id: true, name: true } },
        orders: { select: { id: true } },
      },
    }),
    prisma.payment.count({ where }),
  ]);

  return {
    data: rows.map(({ orders, ...p }) => ({ ...p, orderIds: orders.map((o) => o.id) })),
    pagination: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) },
  };
}
