import { randomBytes } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { addDays, startOfYMDWIB } from '../lib/time.js';
import {
  allowedActions,
  handoverTarget,
  isFinal,
  nextStatus,
  routeOf,
} from '../domain/order-flow.js';
import { priceItems } from '../domain/pricing.js';

const ESTIMATE_DAYS = 3; // BR-13

function phoneSearchTerms(q) {
  if (q.trim().startsWith('#')) return [];
  const terms = new Set();
  const digits = q.replace(/\D/g, '');
  if (digits.length >= 3) {
    terms.add(digits);
    if (digits.startsWith('0')) {
      terms.add(`62${digits.slice(1)}`);
    } else if (digits.startsWith('8')) {
      terms.add(`62${digits}`);
    }
  } else if (digits.startsWith('08')) {
    terms.add('628');
  }
  return [...terms];
}

function parseOrderIdQuery(q) {
  const cleaned = q.trim().replace(/^#/, '');
  if (!/^\d+$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isSafeInteger(num) && num > 0 && num <= 2147483647 ? num : null;
}

const QUEUE_FILTERS = {
  WASH: { status: 'DITERIMA', needsWash: true },
  IRON: {
    OR: [
      { status: 'DICUCI', needsIron: true },
      { status: 'DITERIMA', needsWash: false },
    ],
  },
  DELIVER: { status: 'SELESAI', handoverMethod: 'ANTAR' },
  PICKUP: { status: 'SELESAI', handoverMethod: 'AMBIL' },
};

function serializeOrder(order, userRole) {
  return {
    ...order,
    items: order.items.map((item) => ({
      ...item,
      quantity: Number(item.quantity),
    })),
    route: routeOf(order),
    nextStatus: nextStatus(order),
    allowedActions: allowedActions(order, userRole),
  };
}

// Isi lengkap untuk halaman detail nota.
const DETAIL_INCLUDE = {
  customer: {
    select: { id: true, name: true, phone: true, address: true, paymentType: true },
  },
  items: { orderBy: { id: 'asc' } },
  logs: {
    orderBy: { createdAt: 'asc' },
    include: { user: { select: { id: true, name: true } } },
  },
  createdBy: { select: { id: true, name: true } },
};

async function loadOrder(client, id, userRole) {
  const order = await client.order.findUnique({ where: { id }, include: DETAIL_INCLUDE });
  if (!order) throw notFound('Nota tidak ditemukan');
  return serializeOrder(order, userRole);
}

// BR-03: harga dari DB, bukan dari client.
async function buildItems(tx, items) {
  const services = await tx.service.findMany({
    where: { id: { in: items.map((i) => i.serviceId) } },
  });
  const priced = priceItems(items, services);
  if (priced.errors) {
    throw badRequest('VALIDATION_ERROR', 'Data belum benar', { fields: priced.errors });
  }
  return priced;
}

// BR-12: ANTAR hanya jika pelanggan punya alamat.
function assertCanDeliver(customer, handoverMethod) {
  if (handoverMethod === 'ANTAR' && !customer.address?.trim()) {
    throw badRequest('ADDRESS_REQUIRED', 'Pelanggan belum punya alamat, tidak bisa diantar', {
      fields: { handoverMethod: 'Isi alamat pelanggan dulu untuk memilih diantar' },
    });
  }
}

export async function getOrder(id, userRole) {
  return loadOrder(prisma, id, userRole);
}

export async function createOrder({ customerId, handoverMethod, items }, user) {
  return prisma.$transaction(async (tx) => {
    const customer = await tx.customer.findUnique({ where: { id: customerId } });
    if (!customer) {
      throw badRequest('VALIDATION_ERROR', 'Data belum benar', {
        fields: { customerId: 'Pelanggan tidak ditemukan' },
      });
    }
    assertCanDeliver(customer, handoverMethod);
    const priced = await buildItems(tx, items);

    const order = await tx.order.create({
      data: {
        trackingToken: randomBytes(9).toString('base64url'), // 12 karakter, BR-14
        customerId,
        handoverMethod,
        needsWash: priced.needsWash,
        needsIron: priced.needsIron,
        total: priced.total,
        estimatedDoneAt: addDays(new Date(), ESTIMATE_DAYS),
        createdById: user.id,
        items: { create: priced.items },
      },
    });
    await tx.orderLog.create({
      data: {
        orderId: order.id,
        orderRef: order.id,
        userId: user.id,
        action: 'DIBUAT',
        toStatus: order.status,
        detail: `Total Rp${priced.total}`,
      },
    });
    return loadOrder(tx, order.id, user.role);
  });
}

// BR-08: item hanya saat DITERIMA, metode serah sampai sebelum serah terima.
export async function updateOrder(id, { items, handoverMethod }, user) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id }, include: { customer: true } });
    if (!order) throw notFound('Nota tidak ditemukan');
    if (items && order.status !== 'DITERIMA') {
      throw conflict('ORDER_LOCKED', 'Isi nota hanya bisa diubah selama status Diterima');
    }
    if (handoverMethod && isFinal(order.status)) {
      throw conflict('ORDER_LOCKED', 'Nota sudah diserahkan, metode serah tidak bisa diubah');
    }
    const method = handoverMethod ?? order.handoverMethod;
    if (method !== order.handoverMethod) assertCanDeliver(order.customer, method);

    const data = { handoverMethod: method };
    const changes = [];
    if (method !== order.handoverMethod) changes.push(`metode serah ${order.handoverMethod} → ${method}`);

    let priced;
    if (items) {
      priced = await buildItems(tx, items);
      Object.assign(data, {
        needsWash: priced.needsWash,
        needsIron: priced.needsIron,
        total: priced.total,
      });
      changes.push(`item diperbarui, total Rp${order.total} → Rp${priced.total}`);
    }

    // CAS: gagal jika status berubah sejak dibaca (mis. ada yang menekan Lanjut).
    const { count } = await tx.order.updateMany({ where: { id, status: order.status }, data });
    if (count !== 1) throw conflict('STATUS_CHANGED', 'Status nota sudah berubah, muat ulang data');

    if (priced) {
      await tx.orderItem.deleteMany({ where: { orderId: id } });
      await tx.orderItem.createMany({ data: priced.items.map((i) => ({ ...i, orderId: id })) });
    }
    if (changes.length) {
      await tx.orderLog.create({
        data: { orderId: id, orderRef: id, userId: user.id, action: 'DIUBAH', detail: changes.join('; ') },
      });
    }
    return loadOrder(tx, id, user.role);
  });
}

// BR-09: hanya DITERIMA, hanya pemilik (dicek di route).
export async function deleteOrder(id, user) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id }, include: { customer: true } });
    if (!order) throw notFound('Nota tidak ditemukan');
    if (order.status !== 'DITERIMA') {
      throw conflict('ORDER_LOCKED', 'Nota hanya bisa dihapus selama status Diterima');
    }
    // Log tetap ada setelah nota dihapus: orderId menjadi null, orderRef menyimpan nomornya.
    await tx.orderLog.create({
      data: {
        orderId: id,
        orderRef: id,
        userId: user.id,
        action: 'DIHAPUS',
        fromStatus: order.status,
        detail: `${order.customer.name}, total Rp${order.total}`,
      },
    });
    const { count } = await tx.order.deleteMany({ where: { id, status: 'DITERIMA' } });
    if (count !== 1) throw conflict('STATUS_CHANGED', 'Status nota sudah berubah, muat ulang data');
  });
}

// BR-01, BR-02 (docs/04 §5.1).
export async function advanceOrder(id, fromStatus, user) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id } });
    if (!order) throw notFound('Nota tidak ditemukan');
    if (order.status !== fromStatus) throw conflict('STATUS_CHANGED', 'Status sudah berubah');
    const to = nextStatus(order);
    if (!to) throw conflict('INVALID_TRANSITION', 'Nota ini tidak bisa dilanjutkan');

    const { count } = await tx.order.updateMany({
      where: { id, status: fromStatus },
      data: { status: to },
    });
    if (count !== 1) throw conflict('STATUS_CHANGED', 'Status sudah berubah');

    await tx.orderLog.create({
      data: { orderId: id, orderRef: id, userId: user.id, action: 'STATUS_MAJU', fromStatus, toStatus: to },
    });
    return loadOrder(tx, id, user.role);
  });
}

// BR-04, BR-05, BR-06 (docs/04 §5.2). Payment dibuat sebelum update bersyarat:
// jika update gagal, Payment ikut di-rollback.
export async function handoverOrder(id, user) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id }, include: { customer: true } });
    if (!order) throw notFound('Nota tidak ditemukan');
    if (order.status !== 'SELESAI') {
      throw conflict('NOT_READY', 'Cucian belum selesai atau sudah diserahkan');
    }
    const to = handoverTarget(order);
    const payNow = order.customer.paymentType === 'LANGSUNG';

    let paymentId = null;
    if (payNow) {
      const payment = await tx.payment.create({
        data: {
          customerId: order.customerId,
          kind: 'SERAH_TERIMA',
          amount: order.total,
          receivedById: user.id,
        },
      });
      paymentId = payment.id;
    }

    const { count } = await tx.order.updateMany({
      where: { id, status: 'SELESAI' },
      data: {
        status: to,
        handedOverAt: new Date(),
        ...(payNow && { paymentStatus: 'LUNAS', paymentId }),
      },
    });
    if (count !== 1) throw conflict('NOT_READY', 'Cucian sudah diserahkan');

    await tx.orderLog.create({
      data: {
        orderId: id,
        orderRef: id,
        userId: user.id,
        action: 'DISERAHKAN',
        fromStatus: 'SELESAI',
        toStatus: to,
        detail: payNow ? `Lunas Rp${order.total}` : 'Masuk tagihan bulanan',
      },
    });
    return loadOrder(tx, id, user.role);
  });
}

export async function listOrders(filters, userRole) {
  const {
    q,
    status,
    paymentStatus,
    handoverMethod,
    paymentType,
    dateFrom,
    dateTo,
    queue,
    sortBy,
    sortOrder,
    page,
    pageSize,
  } = filters;

  const andClauses = [];

  if (q) {
    const orderId = parseOrderIdQuery(q);
    const phoneOrs = phoneSearchTerms(q).map((term) => ({
      customer: { phone: { contains: term } },
    }));
    andClauses.push({
      OR: [
        ...(orderId ? [{ id: orderId }] : []),
        { customer: { name: { contains: q, mode: 'insensitive' } } },
        ...phoneOrs,
      ],
    });
  }

  if (status) andClauses.push({ status });
  if (paymentStatus) andClauses.push({ paymentStatus });
  if (handoverMethod) andClauses.push({ handoverMethod });
  if (paymentType) andClauses.push({ customer: { paymentType } });
  if (dateFrom) andClauses.push({ createdAt: { gte: startOfYMDWIB(dateFrom) } });
  if (dateTo) andClauses.push({ createdAt: { lt: startOfYMDWIB(dateTo, 1) } });
  if (queue) andClauses.push(QUEUE_FILTERS[queue]);

  const where = andClauses.length ? { AND: andClauses } : {};
  const skip = (page - 1) * pageSize;

  const [rows, totalItems] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: [{ [sortBy]: sortOrder }, { id: sortOrder }],
      skip,
      take: pageSize,
      include: {
        customer: {
          select: { id: true, name: true, phone: true, address: true, paymentType: true },
        },
        items: {
          orderBy: { id: 'asc' },
        },
      },
    }),
    prisma.order.count({ where }),
  ]);

  return {
    data: rows.map((row) => serializeOrder(row, userRole)),
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / pageSize),
    },
  };
}
