import { prisma } from '../lib/prisma.js';
import { allowedActions, nextStatus } from '../domain/order-flow.js';

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

function startOfYMDWIB(ymd, addDays = 0) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + addDays) - WIB_OFFSET_MS);
}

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
    nextStatus: nextStatus(order),
    allowedActions: allowedActions(order, userRole),
  };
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
