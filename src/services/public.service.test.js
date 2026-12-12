import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maskCustomerName } from './public.service.js';

test('maskCustomerName menyamarkan nama dengan aman', () => {
  assert.equal(maskCustomerName('Ani Wijaya'), 'Ani W.');
  assert.equal(maskCustomerName('Siti Nur Haliza'), 'Siti N. H.');
  assert.equal(maskCustomerName('  Budi   Santoso  '), 'Budi S.');
  assert.equal(maskCustomerName('Ani'), 'An***');
  assert.equal(maskCustomerName('Bo'), 'B.');
  assert.equal(maskCustomerName(''), 'Pelanggan');
  assert.equal(maskCustomerName(null), 'Pelanggan');
});
