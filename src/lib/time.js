// Waktu disimpan UTC. Batas hari/bulan dihitung dalam WIB (Asia/Jakarta, UTC+7, tanpa DST).
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

// Awal hari (00.00 WIB) dari tanggal tertentu, dikembalikan sebagai Date UTC.
export function startOfDayWIB(date = new Date()) {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  return new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate()) - WIB_OFFSET_MS);
}

// Awal bulan (tanggal 1, 00.00 WIB).
export function startOfMonthWIB(date = new Date()) {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  return new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), 1) - WIB_OFFSET_MS);
}

// Awal hari (00.00 WIB) dari tanggal "YYYY-MM-DD", digeser offsetDays hari.
export function startOfYMDWIB(ymd, offsetDays = 0) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + offsetDays) - WIB_OFFSET_MS);
}

// Periode tagihan "YYYY-MM" menurut WIB.
export function periodOf(date = new Date()) {
  const wib = new Date(date.getTime() + WIB_OFFSET_MS);
  return `${wib.getUTCFullYear()}-${String(wib.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function addDays(date, days) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}
