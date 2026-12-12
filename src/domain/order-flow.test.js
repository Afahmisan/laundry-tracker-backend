import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  nextStatus,
  routeOf,
  handoverTarget,
  isFinal,
  flagsFromServices,
  allowedActions,
  partsOf,
  orderStatusOf,
} from './order-flow.js';

const walk = (flags) => {
  const path = [];
  let status = 'DITERIMA';
  while (status) {
    path.push(status);
    status = nextStatus({ ...flags, status });
  }
  return path;
};

test('cuci + setrika melewati semua tahap', () => {
  assert.deepEqual(walk({ needsWash: true, needsIron: true }), ['DITERIMA', 'DICUCI', 'DISETRIKA', 'SELESAI']);
});

test('setrika saja melewati tahap cuci', () => {
  assert.deepEqual(walk({ needsWash: false, needsIron: true }), ['DITERIMA', 'DISETRIKA', 'SELESAI']);
});

test('cuci saja (sepatu, boneka, karpet) melewati tahap setrika', () => {
  assert.deepEqual(walk({ needsWash: true, needsIron: false }), ['DITERIMA', 'DICUCI', 'SELESAI']);
});

test('SELESAI dan status final tidak bisa dilanjutkan dengan tombol Lanjut', () => {
  for (const status of ['SELESAI', 'DIAMBIL', 'DIANTAR']) {
    assert.equal(nextStatus({ status, needsWash: true, needsIron: true }), null);
  }
});

test('serah terima bercabang sesuai metode', () => {
  assert.equal(handoverTarget({ handoverMethod: 'AMBIL' }), 'DIAMBIL');
  assert.equal(handoverTarget({ handoverMethod: 'ANTAR' }), 'DIANTAR');
  assert.ok(isFinal('DIAMBIL') && isFinal('DIANTAR') && !isFinal('SELESAI'));
});

test('rute lengkap untuk halaman tracking', () => {
  assert.deepEqual(routeOf({ needsWash: true, needsIron: false, handoverMethod: 'ANTAR' }), [
    'DITERIMA', 'DICUCI', 'SELESAI', 'DIANTAR',
  ]);
});

test('nota campuran: penanda = gabungan layanan', () => {
  const flags = flagsFromServices([
    { needsWash: false, needsIron: true }, // setrika saja
    { needsWash: true, needsIron: false }, // sepatu
  ]);
  assert.deepEqual(flags, { needsWash: true, needsIron: true, needsPacking: false });
});

test('allowedActions mengikuti status dan peran pengguna', () => {
  assert.deepEqual(allowedActions({ status: 'DITERIMA' }, 'OWNER'), [
    'ADVANCE',
    'EDIT_ITEMS',
    'CHANGE_HANDOVER',
    'DELETE',
  ]);
  assert.deepEqual(allowedActions({ status: 'DITERIMA' }, 'STAFF'), [
    'ADVANCE',
    'EDIT_ITEMS',
    'CHANGE_HANDOVER',
  ]);
  assert.deepEqual(allowedActions({ status: 'DICUCI' }, 'STAFF'), ['ADVANCE', 'CHANGE_HANDOVER']);
  assert.deepEqual(allowedActions({ status: 'DISETRIKA' }, 'OWNER'), ['ADVANCE', 'CHANGE_HANDOVER']);
  assert.deepEqual(allowedActions({ status: 'SELESAI' }, 'STAFF'), ['HANDOVER', 'CHANGE_HANDOVER']);
  assert.deepEqual(allowedActions({ status: 'DIAMBIL' }, 'OWNER'), []);
  assert.deepEqual(allowedActions({ status: 'DIANTAR' }, 'STAFF'), []);
});

test('cuci saja yang perlu packing melewati tahap DIKEMAS', () => {
  assert.deepEqual(walk({ needsWash: true, needsIron: false, needsPacking: true }), [
    'DITERIMA', 'DICUCI', 'DIKEMAS', 'SELESAI',
  ]);
});

test('cucian yang disetrika lalu dikemas: packing setelah setrika', () => {
  assert.deepEqual(walk({ needsWash: true, needsIron: true, needsPacking: true }), [
    'DITERIMA', 'DICUCI', 'DISETRIKA', 'DIKEMAS', 'SELESAI',
  ]);
});

const item = (id, serviceName, flags, status = 'DITERIMA') => ({ id, serviceName, status, ...flags });
const SETRIKA = { needsWash: true, needsIron: true, needsPacking: false };
const KEMAS = { needsWash: true, needsIron: false, needsPacking: true };

test('nota campur dipecah per bagian sesuai rute', () => {
  const parts = partsOf([
    item(1, 'Cuci + Setrika', SETRIKA),
    item(2, 'Sepatu', KEMAS),
    item(3, 'Boneka', KEMAS),
  ]);
  assert.equal(parts.length, 2);
  assert.deepEqual(parts[0].itemIds, [1]);
  assert.deepEqual(parts[1].itemIds, [2, 3]);
  assert.equal(parts[1].label, 'Sepatu, Boneka');
  assert.deepEqual(parts[1].route, ['DITERIMA', 'DICUCI', 'DIKEMAS', 'SELESAI']);
  assert.equal(parts[1].nextStatus, 'DICUCI');
});

test('status nota = bagian paling lambat, SELESAI jika semua selesai', () => {
  const parts = partsOf([item(1, 'Cuci + Setrika', SETRIKA, 'SELESAI'), item(2, 'Sepatu', KEMAS, 'DICUCI')]);
  assert.equal(orderStatusOf(parts), 'DICUCI');
  const done = partsOf([item(1, 'Cuci + Setrika', SETRIKA, 'SELESAI'), item(2, 'Sepatu', KEMAS, 'SELESAI')]);
  assert.equal(orderStatusOf(done), 'SELESAI');
});

test('item tidak bisa diubah jika salah satu bagian sudah dikerjakan', () => {
  const parts = partsOf([item(1, 'Setrika Saja', { needsWash: false, needsIron: true }, 'DISETRIKA'), item(2, 'Sepatu', KEMAS)]);
  assert.deepEqual(allowedActions({ status: 'DITERIMA', parts }, 'OWNER'), ['ADVANCE', 'CHANGE_HANDOVER']);
});
