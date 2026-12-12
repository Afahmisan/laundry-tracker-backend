import { prisma } from '../lib/prisma.js';
import { notFound } from '../lib/errors.js';
import { partsOf, routeOf } from '../domain/order-flow.js';

export function maskCustomerName(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'Pelanggan';
  if (parts.length === 1) {
    const word = parts[0];
    return word.length <= 2 ? `${word[0]}.` : `${word.slice(0, 2)}***`;
  }
  const rest = parts.slice(1).map((p) => `${p[0].toUpperCase()}.`);
  return `${parts[0]} ${rest.join(' ')}`;
}

export async function getPublicOrderByToken(token) {
  const order = await prisma.order.findUnique({
    where: { trackingToken: token },
    select: {
      id: true,
      status: true,
      paymentStatus: true,
      handoverMethod: true,
      needsWash: true,
      needsIron: true,
      needsPacking: true,
      total: true,
      estimatedDoneAt: true,
      createdAt: true,
      customer: {
        select: { name: true },
      },
      items: {
        orderBy: { id: 'asc' },
        select: {
          id: true,
          serviceName: true,
          status: true,
          needsWash: true,
          needsIron: true,
          needsPacking: true,
          unit: true,
          unitPrice: true,
          quantity: true,
          subtotal: true,
        },
      },
    },
  });

  if (!order) {
    throw notFound('Nota tidak ditemukan. Periksa kembali tautan dari WA.');
  }

  return {
    id: order.id,
    status: order.status,
    route: routeOf(order),
    // Progres per bagian (nota campur). Satu bagian = tampilan biasa.
    parts: partsOf(order.items).map(({ label, route, status }) => ({ label, route, status })),
    paymentStatus: order.paymentStatus,
    handoverMethod: order.handoverMethod,
    total: order.total,
    estimatedDoneAt: order.estimatedDoneAt,
    createdAt: order.createdAt,
    customerName: maskCustomerName(order.customer.name),
    items: order.items.map((item) => ({
      ...item,
      quantity: Number(item.quantity),
    })),
  };
}
