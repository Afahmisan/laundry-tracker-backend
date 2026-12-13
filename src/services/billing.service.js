import { prisma } from '../lib/prisma.js';
import { notFound } from '../lib/errors.js';
import { periodOf, startOfDayWIB } from '../lib/time.js';

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const FINAL_STATUSES = ['DIAMBIL', 'DIANTAR'];

function phoneSearchTerms(q) {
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

// Jatuh tempo periode YYYY-MM = tanggal 10 bulan berikutnya (00.00 WIB).
export function billingPeriodInfo(period, now = new Date()) {
  const [year, month] = period.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1) - WIB_OFFSET_MS);
  const end = new Date(Date.UTC(year, month, 1) - WIB_OFFSET_MS);
  const dueDate = new Date(Date.UTC(year, month, 10) - WIB_OFFSET_MS);
  const isOverdue = startOfDayWIB(now).getTime() > dueDate.getTime();
  return { period, start, end, dueDate, isOverdue };
}

async function listAllPeriodsBilling({ overdue, q, page, pageSize }) {
  const where = {
    status: { in: FINAL_STATUSES },
    paymentStatus: 'BELUM_LUNAS',
  };

  if (q) {
    const phoneOrs = phoneSearchTerms(q).map((term) => ({ phone: { contains: term } }));
    where.customer = {
      OR: [{ name: { contains: q, mode: 'insensitive' } }, ...phoneOrs],
    };
  }

  const orders = await prisma.order.findMany({
    where,
    select: { customerId: true, total: true, createdAt: true },
  });

  const periodCache = new Map();
  const getInfo = (p) => {
    if (!periodCache.has(p)) periodCache.set(p, billingPeriodInfo(p));
    return periodCache.get(p);
  };

  const buckets = new Map();
  for (const o of orders) {
    const rowPeriod = periodOf(o.createdAt);
    const key = `${o.customerId}|${rowPeriod}`;
    if (!buckets.has(key)) {
      buckets.set(key, { customerId: o.customerId, period: rowPeriod, orderCount: 0, amount: 0 });
    }
    const bucket = buckets.get(key);
    bucket.orderCount += 1;
    bucket.amount += o.total;
  }

  const rows = [...buckets.values()]
    .map((b) => {
      const info = getInfo(b.period);
      return { ...b, dueDate: info.dueDate, isOverdue: info.isOverdue };
    })
    .filter((r) => overdue === undefined || r.isOverdue === overdue)
    .sort(
      (a, b) =>
        Number(b.isOverdue) - Number(a.isOverdue) ||
        a.period.localeCompare(b.period) ||
        b.amount - a.amount ||
        a.customerId - b.customerId,
    );

  const totalItems = rows.length;
  const startIdx = (page - 1) * pageSize;
  const pageRows = rows.slice(startIdx, startIdx + pageSize);

  const customerIds = [...new Set(pageRows.map((r) => r.customerId))];
  const customers = customerIds.length
    ? await prisma.customer.findMany({
        where: { id: { in: customerIds } },
        select: { id: true, name: true, phone: true, address: true, paymentType: true },
      })
    : [];
  const customerMap = new Map(customers.map((c) => [c.id, c]));

  return {
    data: pageRows.map((r) => ({
      customer: customerMap.get(r.customerId) ?? { id: r.customerId },
      period: r.period,
      orderCount: r.orderCount,
      amount: r.amount,
      dueDate: r.dueDate,
      isOverdue: r.isOverdue,
    })),
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / pageSize),
    },
  };
}

export async function listBilling({ period, overdue, q, page, pageSize }) {
  if (period === 'ALL') {
    return listAllPeriodsBilling({ overdue, q, page, pageSize });
  }

  const info = billingPeriodInfo(period);

  if (overdue !== undefined && overdue !== info.isOverdue) {
    return {
      data: [],
      pagination: { page, pageSize, totalItems: 0, totalPages: 0 },
    };
  }

  const where = {
    status: { in: FINAL_STATUSES },
    paymentStatus: 'BELUM_LUNAS',
    createdAt: { gte: info.start, lt: info.end },
  };

  if (q) {
    const phoneOrs = phoneSearchTerms(q).map((term) => ({ phone: { contains: term } }));
    where.customer = {
      OR: [{ name: { contains: q, mode: 'insensitive' } }, ...phoneOrs],
    };
  }

  const groups = await prisma.order.groupBy({
    by: ['customerId'],
    where,
    _count: { _all: true },
    _sum: { total: true },
  });

  groups.sort(
    (a, b) => (b._sum.total ?? 0) - (a._sum.total ?? 0) || a.customerId - b.customerId,
  );

  const totalItems = groups.length;
  const startIdx = (page - 1) * pageSize;
  const pageGroups = groups.slice(startIdx, startIdx + pageSize);

  const customerIds = pageGroups.map((g) => g.customerId);
  const customers = customerIds.length
    ? await prisma.customer.findMany({
        where: { id: { in: customerIds } },
        select: { id: true, name: true, phone: true, address: true, paymentType: true },
      })
    : [];
  const customerMap = new Map(customers.map((c) => [c.id, c]));

  const data = pageGroups.map((g) => ({
    customer: customerMap.get(g.customerId) ?? { id: g.customerId },
    period: info.period,
    orderCount: g._count._all,
    amount: g._sum.total ?? 0,
    dueDate: info.dueDate,
    isOverdue: info.isOverdue,
  }));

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

export async function getCustomerBilling(customerId, period) {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { id: true, name: true, phone: true, address: true, paymentType: true },
  });
  if (!customer) throw notFound('Pelanggan tidak ditemukan');

  const info = billingPeriodInfo(period);
  const rows = await prisma.order.findMany({
    where: {
      customerId,
      status: { in: FINAL_STATUSES },
      paymentStatus: 'BELUM_LUNAS',
      createdAt: { gte: info.start, lt: info.end },
    },
    orderBy: { createdAt: 'asc' },
    include: {
      items: { orderBy: { id: 'asc' } },
    },
  });

  const orders = rows.map((order) => ({
    ...order,
    items: order.items.map((item) => ({
      ...item,
      quantity: Number(item.quantity),
    })),
  }));

  const amount = orders.reduce((sum, o) => sum + o.total, 0);

  return {
    customer,
    period: info.period,
    dueDate: info.dueDate,
    isOverdue: orders.length > 0 && info.isOverdue,
    orderCount: orders.length,
    amount,
    orders,
  };
}
