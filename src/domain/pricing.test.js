import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priceItems } from './pricing.js';

const services = [
  { id: 1, name: 'Cuci + Setrika', unit: 'KG', price: 7000, needsWash: true, needsIron: true, active: true },
  { id: 2, name: 'Setrika Saja', unit: 'KG', price: 5000, needsWash: false, needsIron: true, active: true },
  { id: 3, name: 'Bed Cover', unit: 'PCS', price: 25000, needsWash: true, needsIron: false, active: true },
  { id: 4, name: 'Lama', unit: 'KG', price: 1000, needsWash: true, needsIron: false, active: false },
];

test('priceItems menghitung subtotal dan total dari harga tersimpan', () => {
  const result = priceItems(
    [
      { serviceId: 1, quantity: 3.5 },
      { serviceId: 3, quantity: 1 },
    ],
    services,
  );
  assert.deepEqual(
    result.items.map((r) => [r.serviceName, r.unitPrice, r.subtotal]),
    [
      ['Cuci + Setrika', 7000, 24500],
      ['Bed Cover', 25000, 25000],
    ],
  );
  assert.equal(result.total, 49500);
  assert.equal(result.needsWash, true);
  assert.equal(result.needsIron, true);
});

test('priceItems: nota setrika saja tidak perlu cuci', () => {
  const result = priceItems([{ serviceId: 2, quantity: 2 }], services);
  assert.equal(result.needsWash, false);
  assert.equal(result.needsIron, true);
  assert.equal(result.total, 10000);
});

test('priceItems menolak layanan nonaktif atau tidak ada', () => {
  const result = priceItems(
    [
      { serviceId: 4, quantity: 1 },
      { serviceId: 99, quantity: 1 },
    ],
    services,
  );
  assert.deepEqual(Object.keys(result.errors), ['items.0.serviceId', 'items.1.serviceId']);
});

test('priceItems menolak jumlah pecahan untuk satuan pcs', () => {
  const result = priceItems([{ serviceId: 3, quantity: 1.5 }], services);
  assert.ok(result.errors['items.0.quantity']);
});
