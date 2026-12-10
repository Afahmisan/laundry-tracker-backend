// Normalisasi nomor WA Indonesia ke format 628xxxxxxxx (dipakai wa.me dan kolom unik).
// Mengembalikan null jika format tidak valid.
export function normalizePhone(input) {
  let digits = String(input ?? '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  return /^628\d{7,11}$/.test(digits) ? digits : null;
}
