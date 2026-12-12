// Aturan alur status nota (BR-01, BR-04). Fungsi murni: tanpa database,
// supaya bisa diuji langsung dan menjadi satu-satunya sumber kebenaran.
const FINAL = ['DIAMBIL', 'DIANTAR'];

export const isFinal = (status) => FINAL.includes(status);

// Tahap berikutnya untuk tombol "Lanjut". null = tidak bisa dilanjutkan
// (SELESAI memakai serah terima, status final tidak bisa berubah).
export function nextStatus({ status, needsWash, needsIron }) {
  switch (status) {
    case 'DITERIMA':
      return needsWash ? 'DICUCI' : 'DISETRIKA';
    case 'DICUCI':
      return needsIron ? 'DISETRIKA' : 'SELESAI';
    case 'DISETRIKA':
      return 'SELESAI';
    default:
      return null;
  }
}

export function handoverTarget({ handoverMethod }) {
  return handoverMethod === 'ANTAR' ? 'DIANTAR' : 'DIAMBIL';
}

// Rute lengkap nota, untuk langkah-langkah di halaman tracking.
export function routeOf({ needsWash, needsIron, handoverMethod }) {
  return [
    'DITERIMA',
    ...(needsWash ? ['DICUCI'] : []),
    ...(needsIron ? ['DISETRIKA'] : []),
    'SELESAI',
    handoverTarget({ handoverMethod }),
  ];
}

// Penanda rute nota diturunkan dari layanan di dalamnya.
export function flagsFromServices(services) {
  return {
    needsWash: services.some((s) => s.needsWash),
    needsIron: services.some((s) => s.needsIron),
  };
}

// Tindakan yang diizinkan per status dan peran pengguna (docs/03 §1, docs/04 §6.5).
export function allowedActions({ status }, role) {
  switch (status) {
    case 'DITERIMA':
      return ['ADVANCE', 'EDIT_ITEMS', 'CHANGE_HANDOVER', ...(role === 'OWNER' ? ['DELETE'] : [])];
    case 'DICUCI':
    case 'DISETRIKA':
      return ['ADVANCE', 'CHANGE_HANDOVER'];
    case 'SELESAI':
      return ['HANDOVER', 'CHANGE_HANDOVER'];
    default:
      return [];
  }
}
