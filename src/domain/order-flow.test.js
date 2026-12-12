import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  nextStatus,
  routeOf,
  handoverTarget,
  isFinal,
  flagsFromServices,
  allowedActions,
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
  assert.deepEqual(flags, { needsWash: true, needsIron: true });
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
