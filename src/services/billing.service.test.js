import { test } from 'node:test';
import assert from 'node:assert/strict';
import { billingPeriodInfo } from './billing.service.js';

test('jatuh tempo tagihan adalah tanggal 10 bulan berikutnya pukul 00.00 WIB', () => {
  const onDueDay = new Date('2026-11-10T10:00:00+07:00');
  const infoOnDue = billingPeriodInfo('2026-10', onDueDay);
  assert.equal(infoOnDue.start.toISOString(), '2026-09-30T17:00:00.000Z');
  assert.equal(infoOnDue.end.toISOString(), '2026-10-31T17:00:00.000Z');
  assert.equal(infoOnDue.dueDate.toISOString(), '2026-11-09T17:00:00.000Z');
  assert.equal(infoOnDue.isOverdue, false);

  const dayAfterDue = new Date('2026-11-11T00:00:00+07:00');
  const infoLate = billingPeriodInfo('2026-10', dayAfterDue);
  assert.equal(infoLate.isOverdue, true);
});

test('peralihan tahun Desember ke Januari menghitung jatuh tempo tahun berikutnya', () => {
  const jan10 = new Date('2027-01-10T23:59:00+07:00');
  const decDue = billingPeriodInfo('2026-12', jan10);
  assert.equal(decDue.end.toISOString(), '2026-12-31T17:00:00.000Z');
  assert.equal(decDue.dueDate.toISOString(), '2027-01-09T17:00:00.000Z');
  assert.equal(decDue.isOverdue, false);

  const jan11 = new Date('2027-01-11T00:00:00+07:00');
  assert.equal(billingPeriodInfo('2026-12', jan11).isOverdue, true);
});
