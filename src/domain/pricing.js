// Harga nota (BR-03). Fungsi murni: harga selalu diambil dari Service yang
// tersimpan, lalu disalin ke item sebagai snapshot. Nilai dari client diabaikan.
import { flagsFromServices } from './order-flow.js';

// items: [{ serviceId, quantity }], services: baris Service dari DB.
// Mengembalikan item siap simpan, total, dan penanda rute,
// atau { errors } berisi pesan per field jika ada layanan yang tidak valid.
export function priceItems(items, services) {
  const byId = new Map(services.map((s) => [s.id, s]));
  const errors = {};
  const rows = [];

  items.forEach((item, i) => {
    const service = byId.get(item.serviceId);
    if (!service || !service.active) {
      errors[`items.${i}.serviceId`] = 'Layanan tidak ditemukan atau sudah nonaktif';
      return;
    }
    if (service.unit === 'PCS' && !Number.isInteger(item.quantity)) {
      errors[`items.${i}.quantity`] = 'Jumlah satuan pcs harus bilangan bulat';
      return;
    }
    rows.push({
      serviceId: service.id,
      serviceName: service.name,
      unit: service.unit,
      unitPrice: service.price,
      quantity: item.quantity,
      subtotal: Math.round(service.price * item.quantity),
      // Snapshot rute item: menentukan bagian nota tempat item ini dikerjakan.
      ...flagsFromServices([service]),
    });
  });

  if (Object.keys(errors).length) return { errors };

  return {
    items: rows,
    total: rows.reduce((sum, r) => sum + r.subtotal, 0),
    ...flagsFromServices(items.map((item) => byId.get(item.serviceId))),
  };
}
