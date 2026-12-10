// Seed production (FR-23): akun awal + daftar layanan asli.
// Idempoten: aman dijalankan ulang (upsert berdasarkan field unik).
// Harga = harga pasar [ASUMSI], bisa diubah pemilik lewat menu Layanan.
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const karpetBase = { Kecil: 30000, Sedang: 60000, Besar: 100000 };
const kotor = { Ringan: 1, Sedang: 1.25, Berat: 1.5 };
const roundTo5k = (n) => Math.round(n / 5000) * 5000;

const services = [
  { name: 'Cuci + Setrika', unit: 'KG', price: 8000, needsWash: true, needsIron: true },
  { name: 'Cuci Lipat', unit: 'KG', price: 6000, needsWash: true, needsIron: false },
  { name: 'Setrika Saja', unit: 'KG', price: 5000, needsWash: false, needsIron: true },
  { name: 'Bedcover', unit: 'PCS', price: 35000, needsWash: true, needsIron: true },
  { name: 'Selimut', unit: 'PCS', price: 20000, needsWash: true, needsIron: true },
  { name: 'Boneka', unit: 'PCS', price: 15000, needsWash: true, needsIron: false },
  { name: 'Sepatu', unit: 'PCS', price: 30000, needsWash: true, needsIron: false },
  ...Object.entries(karpetBase).flatMap(([size, base]) =>
    Object.entries(kotor).map(([level, factor]) => ({
      name: `Karpet ${size} - Kotor ${level}`,
      unit: 'PCS',
      price: roundTo5k(base * factor),
      needsWash: true,
      needsIron: false, // [ASUMSI] karpet tidak disetrika
    })),
  ),
];

function requireEnv(name) {
  const value = process.env[name];
  if (!value || value.length < 8) {
    throw new Error(`${name} wajib diisi di .env (minimal 8 karakter)`);
  }
  return value;
}

async function main() {
  const users = [
    { username: 'pemilik', name: 'Pemilik', role: 'OWNER', password: requireEnv('SEED_OWNER_PASSWORD') },
    { username: 'staf', name: 'Staf', role: 'STAFF', password: requireEnv('SEED_STAFF_PASSWORD') },
  ];

  for (const { password, ...user } of users) {
    // Password hanya di-set saat akun pertama kali dibuat, supaya seed ulang
    // tidak menimpa password yang sudah diganti pemilik.
    await prisma.user.upsert({
      where: { username: user.username },
      update: {},
      create: { ...user, passwordHash: await bcrypt.hash(password, 10) },
    });
  }

  for (const service of services) {
    // Layanan yang sudah ada tidak ditimpa, supaya harga yang diubah pemilik tetap.
    await prisma.service.upsert({ where: { name: service.name }, update: {}, create: service });
  }

  console.log(`Seed selesai: ${users.length} akun, ${services.length} layanan.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
