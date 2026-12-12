// Aturan alur status nota (BR-01, BR-04). Fungsi murni: tanpa database,
// supaya bisa diuji langsung dan menjadi satu-satunya sumber kebenaran.
//
// Satu nota bisa berisi beberapa "bagian". Bagian = kumpulan item dengan rute
// yang sama, dan dilanjutkan bersama. Status nota = bagian yang paling lambat.
const FINAL = ['DIAMBIL', 'DIANTAR'];

export const isFinal = (status) => FINAL.includes(status);

// Urutan kemajuan. DISETRIKA dan DIKEMAS setara: keduanya tahap akhir sebelum SELESAI.
const RANK = { DITERIMA: 0, DICUCI: 1, DISETRIKA: 2, DIKEMAS: 2, SELESAI: 3 };

// Tahap akhir sebelum SELESAI. Cucian yang disetrika langsung dikemas saat
// disetrika, jadi packing hanya jadi tahap sendiri untuk yang tidak disetrika.
function finishingStep({ needsIron, needsPacking }) {
  if (needsIron) return 'DISETRIKA';
  if (needsPacking) return 'DIKEMAS';
  return null;
}

// Rute satu bagian (tanpa serah terima).
export function partRoute(flags) {
  const finishing = finishingStep(flags);
  return [
    'DITERIMA',
    ...(flags.needsWash ? ['DICUCI'] : []),
    ...(finishing ? [finishing] : []),
    'SELESAI',
  ];
}

// Tahap berikutnya untuk tombol "Lanjut". null = tidak bisa dilanjutkan
// (SELESAI memakai serah terima, status final tidak bisa berubah).
export function nextStatus({ status, ...flags }) {
  const route = partRoute(flags);
  const i = route.indexOf(status);
  return i >= 0 && i < route.length - 1 ? route[i + 1] : null;
}

export function handoverTarget({ handoverMethod }) {
  return handoverMethod === 'ANTAR' ? 'DIANTAR' : 'DIAMBIL';
}

// Rute gabungan nota, untuk garis waktu di halaman detail dan tracking.
export function routeOf({ needsWash, needsIron, needsPacking, handoverMethod }) {
  return [
    'DITERIMA',
    ...(needsWash ? ['DICUCI'] : []),
    ...(needsIron ? ['DISETRIKA'] : []),
    ...(needsPacking ? ['DIKEMAS'] : []),
    'SELESAI',
    handoverTarget({ handoverMethod }),
  ];
}

// Penanda rute nota diturunkan dari layanan di dalamnya.
// needsPacking = ada bagian yang dikemas tersendiri (tidak disetrika).
export function flagsFromServices(services) {
  return {
    needsWash: services.some((s) => s.needsWash),
    needsIron: services.some((s) => s.needsIron),
    needsPacking: services.some((s) => s.needsPacking && !s.needsIron),
  };
}

// Kelompokkan item menjadi bagian. Kunci bagian = rutenya, mis. "DITERIMA>DICUCI>DIKEMAS>SELESAI".
// Item satu bagian selalu dilanjutkan bersama, jadi statusnya sama.
export function partsOf(items) {
  const parts = new Map();
  for (const item of items) {
    const route = partRoute(item);
    const key = route.join('>');
    if (!parts.has(key)) {
      parts.set(key, { key, route, status: item.status, itemIds: [], names: [] });
    }
    const part = parts.get(key);
    part.itemIds.push(item.id);
    part.names.push(item.serviceName);
    if (RANK[item.status] < RANK[part.status]) part.status = item.status;
  }
  return [...parts.values()].map(({ names, ...part }) => ({
    ...part,
    label: names.join(', '),
    nextStatus: nextStatus({ ...flagsOfRoute(part.route), status: part.status }),
  }));
}

function flagsOfRoute(route) {
  return {
    needsWash: route.includes('DICUCI'),
    needsIron: route.includes('DISETRIKA'),
    needsPacking: route.includes('DIKEMAS'),
  };
}

// Status ringkas nota = bagian yang paling lambat.
export function orderStatusOf(parts) {
  return parts.reduce(
    (slowest, p) => (RANK[p.status] < RANK[slowest] ? p.status : slowest),
    parts[0].status,
  );
}

// Tindakan yang diizinkan per status dan peran pengguna (docs/03 §1, docs/04 §6.5).
// Ubah item dan hapus hanya selama semua bagian belum dikerjakan.
export function allowedActions({ status, parts = [] }, role) {
  if (isFinal(status)) return [];
  if (status === 'SELESAI') return ['HANDOVER', 'CHANGE_HANDOVER'];
  const untouched = status === 'DITERIMA' && parts.every((p) => p.status === 'DITERIMA');
  return [
    'ADVANCE',
    ...(untouched ? ['EDIT_ITEMS'] : []),
    'CHANGE_HANDOVER',
    ...(untouched && role === 'OWNER' ? ['DELETE'] : []),
  ];
}
