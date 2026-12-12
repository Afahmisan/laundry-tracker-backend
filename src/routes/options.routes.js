import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';

// Sumber semua dropdown enum (ketentuan brief: pilihan dropdown dari backend).
// Layanan diambil dari GET /services?active=true, pelanggan dari GET /customers?q=.
const toOptions = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const LABELS = {
  orderStatuses: {
    DITERIMA: 'Menunggu antrean',
    DICUCI: 'Sedang dicuci',
    DISETRIKA: 'Sedang disetrika',
    DIKEMAS: 'Sedang dikemas',
    SELESAI: 'Selesai',
    DIAMBIL: 'Sudah diambil',
    DIANTAR: 'Sudah diantar',
  },
  paymentStatuses: { BELUM_LUNAS: 'Belum lunas', LUNAS: 'Lunas' },
  paymentTypes: { LANGSUNG: 'Bayar langsung', BULANAN: 'Bayar bulanan' },
  handoverMethods: { AMBIL: 'Diambil sendiri', ANTAR: 'Diantar' },
  units: { KG: 'kg', PCS: 'pcs' },
};

const router = Router();

router.get('/', requireAuth, (req, res) => {
  res.json(Object.fromEntries(Object.entries(LABELS).map(([key, labels]) => [key, toOptions(labels)])));
});

export default router;
