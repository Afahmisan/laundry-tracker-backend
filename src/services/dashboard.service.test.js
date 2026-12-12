import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregateDailyRevenueWIB, overdueOrderCutoffWIB } from './dashboard.service.js';

test('overdueOrderCutoffWIB mengikuti batas tanggal 10 di WIB dan pergantian tahun', () => {
  // 10 Des 2026 WIB: tagihan Nov (due 10 Des) belum lewat tempo -> cutoff < 1 Nov 2026 WIB
  const dec10 = new Date('2026-12-10T15:00:00+07:00');
  assert.equal(overdueOrderCutoffWIB(dec10).toISOString(), '2026-10-31T17:00:00.000Z');

  // 11 Des 2026 00:00 WIB: tagihan Nov lewat tempo -> cutoff < 1 Des 2026 WIB
  const dec11 = new Date('2026-12-11T00:00:00+07:00');
  assert.equal(overdueOrderCutoffWIB(dec11).toISOString(), '2026-11-30T17:00:00.000Z');

  // 5 Jan 2027 WIB: tagihan Des 2026 belum lewat tempo -> cutoff < 1 Des 2026 WIB
  const jan05 = new Date('2027-01-05T10:00:00+07:00');
  assert.equal(overdueOrderCutoffWIB(jan05).toISOString(), '2026-11-30T17:00:00.000Z');
});

test('aggregateDailyRevenueWIB mengelompokkan pembayaran berdasarkan tanggal WIB', () => {
  const series = aggregateDailyRevenueWIB([
    // 2026-12-10 20:00 UTC = 2026-12-11 03:00 WIB
    { amount: 25000, createdAt: new Date('2026-12-10T20:00:00Z') },
    // 2026-12-11 10:00 WIB
    { amount: 15000, createdAt: new Date('2026-12-11T03:00:00Z') },
    // 2026-12-09 23:00 WIB
    { amount: 30000, createdAt: new Date('2026-12-09T16:00:00Z') },
  ]);

  assert.deepEqual(series, [
    { date: '2026-12-09', amount: 30000 },
    { date: '2026-12-11', amount: 40000 },
  ]);
});
