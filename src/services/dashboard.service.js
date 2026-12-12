import { prisma } from '../lib/prisma.js';
import { addDays, startOfDayWIB, startOfMonthWIB } from '../lib/time.js';

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const ALL_STATUSES = ['DITERIMA', 'DICUCI', 'DISETRIKA', 'SELESAI', 'DIAMBIL', 'DIANTAR'];
const FINAL_STATUSES = ['DIAMBIL', 'DIANTAR'];

function startOfYMDWIB(ymd, offsetDays = 0) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + offsetDays) - WIB_OFFSET_MS);
}

function startOfNextMonthWIB(date = new Date()) {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  return new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth() + 1, 1) - WIB_OFFSET_MS);
}

// Batas createdAt untuk nota final BELUM_LUNAS yang sudah lewat tempo (tgl 10 bulan berikutnya WIB).
export function overdueOrderCutoffWIB(now = new Date()) {
  const wib = new Date(now.getTime() + WIB_OFFSET_MS);
  const year = wib.getUTCFullYear();
  const month = wib.getUTCMonth();
  const day = wib.getUTCDate();
  return day > 10
    ? new Date(Date.UTC(year, month, 1) - WIB_OFFSET_MS)
    : new Date(Date.UTC(year, month - 1, 1) - WIB_OFFSET_MS);
}

export function aggregateDailyRevenueWIB(payments) {
  const byDay = new Map();
  for (const p of payments) {
    const wib = new Date(new Date(p.createdAt).getTime() + WIB_OFFSET_MS);
    const y = wib.getUTCFullYear();
    const m = String(wib.getUTCMonth() + 1).padStart(2, '0');
    const d = String(wib.getUTCDate()).padStart(2, '0');
    const key = `${y}-${m}-${d}`;
    byDay.set(key, (byDay.get(key) ?? 0) + Number(p.amount ?? 0));
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, amount]) => ({ date, amount }));
}

function buildRangeFilter(dateFrom, dateTo, now) {
  if (!dateFrom && !dateTo) {
    return { gte: startOfMonthWIB(now), lt: startOfNextMonthWIB(now) };
  }
  return {
    ...(dateFrom ? { gte: startOfYMDWIB(dateFrom) } : {}),
    ...(dateTo ? { lt: startOfYMDWIB(dateTo, 1) } : {}),
  };
}

export async function getDashboard({ dateFrom, dateTo }, role, now = new Date()) {
  const rangeFilter = buildRangeFilter(dateFrom, dateTo, now);
  const todayStart = startOfDayWIB(now);
  const tomorrowStart = addDays(todayStart, 1);

  const [statusGroups, ordersToday, wash, iron, deliver, pickup] = await Promise.all([
    prisma.order.groupBy({
      by: ['status'],
      where: { createdAt: rangeFilter },
      _count: { _all: true },
    }),
    prisma.order.count({
      where: { createdAt: { gte: todayStart, lt: tomorrowStart } },
    }),
    prisma.order.count({ where: { status: 'DITERIMA', needsWash: true } }),
    prisma.order.count({
      where: {
        OR: [
          { status: 'DICUCI', needsIron: true },
          { status: 'DITERIMA', needsWash: false },
        ],
      },
    }),
    prisma.order.count({ where: { status: 'SELESAI', handoverMethod: 'ANTAR' } }),
    prisma.order.count({ where: { status: 'SELESAI', handoverMethod: 'AMBIL' } }),
  ]);

  const ordersByStatus = Object.fromEntries(ALL_STATUSES.map((s) => [s, 0]));
  for (const g of statusGroups) {
    ordersByStatus[g.status] = g._count._all;
  }

  const result = {
    ordersByStatus,
    ordersToday,
    queues: { WASH: wash, IRON: iron, DELIVER: deliver, PICKUP: pickup },
  };

  if (role === 'OWNER') {
    const cutoff = overdueOrderCutoffWIB(now);
    const [todayAgg, rangeAgg, unpaidAgg, overdueGroups, rangePayments] = await Promise.all([
      prisma.payment.aggregate({
        where: { createdAt: { gte: todayStart, lt: tomorrowStart } },
        _sum: { amount: true },
      }),
      prisma.payment.aggregate({
        where: { createdAt: rangeFilter },
        _sum: { amount: true },
      }),
      prisma.order.aggregate({
        where: { status: { in: FINAL_STATUSES }, paymentStatus: 'BELUM_LUNAS' },
        _sum: { total: true },
      }),
      prisma.order.groupBy({
        by: ['customerId'],
        where: {
          status: { in: FINAL_STATUSES },
          paymentStatus: 'BELUM_LUNAS',
          createdAt: { lt: cutoff },
        },
      }),
      prisma.payment.findMany({
        where: { createdAt: rangeFilter },
        select: { amount: true, createdAt: true },
      }),
    ]);

    result.money = {
      receivedToday: todayAgg._sum.amount ?? 0,
      receivedInRange: rangeAgg._sum.amount ?? 0,
      unpaidMonthly: unpaidAgg._sum.total ?? 0,
      overdueCustomers: overdueGroups.length,
      dailyRevenue: aggregateDailyRevenueWIB(rangePayments),
    };
  }

  return result;
}
