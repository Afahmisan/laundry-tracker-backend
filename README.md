# Laundry Tracker, Backend

Aplikasi pencatatan dan pelacakan laundry. Proyek Akhir Pemrograman Web, Departemen Teknologi Informasi ITS.

- **Repo frontend:** `laundry-tracker-frontend` _(isi tautan GitHub)_
- **Stack:** Express 5 · Prisma 6 · PostgreSQL (Neon) · JavaScript (ES modules)

> README ini adalah README utama proyek. Bagian bertanda _TODO_ dilengkapi sebelum pengumpulan.

## Analisis Singkat

Pelanggan laundry tidak tahu cucian mereka sudah sampai tahap mana, dan sering sungkan bertanya ke toko. Nota masih ditulis tangan sehingga rawan salah paham soal berat dan harga. Pemilik juga harus mengingat sendiri pelanggan bulanan mana yang belum membayar.

Aplikasi ini memberi setiap nota **tautan tracking unik** yang dikirim lewat WhatsApp dan sekaligus berfungsi sebagai nota digital. Staf memajukan status dengan satu ketukan, dan pemilik memantau antrean, pembayaran, serta tagihan bulanan dari dashboard.

Analisis lengkap ada di [`docs/` di repo laundry-tracker](https://github.com/Afahmisan/laundry-tracker/tree/main/docs):

| Dokumen | Isi |
|---|---|
| [01-product-discovery](https://github.com/Afahmisan/laundry-tracker/blob/main/docs/01-product-discovery.md) | Masalah, persona, risiko |
| [02-product-requirements](https://github.com/Afahmisan/laundry-tracker/blob/main/docs/02-product-requirements.md) | PRD, aturan bisnis (BR), kebutuhan fungsional (FR) |
| [03-business-process](https://github.com/Afahmisan/laundry-tracker/blob/main/docs/03-business-process.md) | Diagram status, use case, activity diagram, kasus error |
| [04-system-design](https://github.com/Afahmisan/laundry-tracker/blob/main/docs/04-system-design.md) | Arsitektur, ERD, skema, transaksi, spesifikasi API |
| [05-development-plan](https://github.com/Afahmisan/laundry-tracker/blob/main/docs/05-development-plan.md) | Pembagian tugas, issues, jadwal, strategi uji |

## ERD

Lihat [docs/04-system-design.md §2](https://github.com/Afahmisan/laundry-tracker/blob/main/docs/04-system-design.md). Ringkasnya ada 7 tabel:
- **Order → OrderItem:** relasi induk–detail.
- **Order ↔ Service melalui OrderItem:** relasi many-to-many dengan tabel penghubung.
- **OrderLog:** log yang ditulis dalam transaksi yang sama dengan perubahan datanya.

## Cara Menjalankan (lokal)

Prasyarat: Node.js 20+ dan database PostgreSQL (mis. proyek gratis di [Neon](https://neon.tech)).

```bash
npm install
cp .env.example .env        # lalu isi DATABASE_URL, JWT_SECRET, dan password seed
npx prisma migrate deploy   # buat tabel
npm run db:seed             # akun "pemilik" & "staf" + daftar layanan
npm run dev                 # API di http://localhost:3000/api
```

Perintah lain:

| Perintah | Fungsi |
|---|---|
| `npm test` | Unit test (alur status, normalisasi nomor WA) |
| `npm run db:migrate` | Buat migrasi baru setelah mengubah `schema.prisma` |
| `npm run db:studio` | Lihat isi database di browser |

## Struktur

```
prisma/      schema.prisma · migrations/ · seed.js
src/
  app.js     daftar route /api
  server.js  titik masuk
  lib/        prisma, errors (AppError), time (WIB), phone (normalisasi WA)
  middleware/ auth (requireAuth/requireRole), validate (zod), error-handler
  domain/     order-flow.js: aturan alur status (fungsi murni + test)
  routes/     satu file per resource
```

**Konvensi:**
- Aturan bisnis ada di backend.
- Aksi yang mengubah banyak record memakai `prisma.$transaction` dan menulis `OrderLog`.
- Semua error memakai format `{ error: { code, message, fields? } }`.

## Kontribusi Anggota

_TODO_

| Nama | Peran | Kontribusi |
|---|---|---|
| | PM + Full-stack | |
| | Frontend | |
| | Backend | |

## Tangkapan Layar

_TODO_

## Bukti Pengujian

_TODO:_ Naskah uji ada di [docs/05-development-plan.md §7.1](https://github.com/Afahmisan/laundry-tracker/blob/main/docs/05-development-plan.md).
