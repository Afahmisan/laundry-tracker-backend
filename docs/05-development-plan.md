# Phase 5 — Development Planning: Laundry Tracker

**Status:** v0.1 · **Tanggal:** 2026-12-10 (Kamis)
**Rujukan:** FR/BR ada di [02-product-requirements.md](02-product-requirements.md). Kontrak API dan skema ada di [04-system-design.md](04-system-design.md).
**Batas waktu:** Demo Senin 14 Des 13.00 (localhost) · **Tim:** 3 orang · **Repo:** `laundry-tracker-backend`, `laundry-tracker-frontend`

---

## 1. Peran dan Pembagian Tugas

| Orang | Peran | Area kepemilikan |
|---|---|---|
| **PM (Anda)** | Tech lead + full-stack | Alur nota: buat/ubah/hapus, lanjut tahap, serah terima + transaksi, pelunasan bulanan, `order-flow.js`, review semua PR, deploy |
| **Anggota 2** | Frontend | Semua halaman React, komponen bersama, `api/client.js`, tampilan HP (mobile-first) |
| **Anggota 3** | Backend | Auth, CRUD pelanggan dan layanan, `/options`, daftar nota (cari/filter/urut/pagination), tagihan (GET), dashboard, public tracking |

**Aturan kontribusi:** setiap orang commit atas namanya sendiri, dan PR di-review minimal satu orang lain. Nilai **pemahaman kode** (25) dinilai per individu, jadi setiap orang harus bisa menjelaskan kode yang ia tulis serta alur transaksi utama.

---

## 2. Work Breakdown Structure

```
Laundry Tracker
├── 0. Fondasi ................. setup repo, skema, migrasi, seed, kerangka frontend  ✅ (scaffold)
├── 1. Auth & akses ............ login/logout/me, requireAuth/requireRole, halaman login, ganti password owner
├── 2. Master data ............. CRUD pelanggan, CRUD layanan, /options
├── 3. Nota .................... buat, daftar (cari/filter/urut/page), detail, ubah, hapus
├── 4. Alur kerja .............. lanjut tahap (CAS), tab Kerja Hari Ini, serah terima + lunasi (transaksi)
├── 5. Uang .................... tagihan bulanan, pelunasan (transaksi), riwayat pembayaran
├── 6. Pelanggan publik ........ /t/:token, tombol WA (wa.me), simpan PDF
├── 7. Dashboard ............... ringkasan status/antrean/uang + polling 30 detik
└── 8. Penyerahan .............. pengujian, README, screenshot, bukti uji, deploy
```

---

## 3. GitHub Issues

Label: `be` (backend), `fe` (frontend), `must`/`should`/`could`. **Dep** = issue yang harus selesai lebih dulu.

| # | Judul | Repo | Pemilik | Dep | Prioritas | Rujukan |
|---|---|---|---|---|---|---|
| 1 | Scaffold repo, skema Prisma, migrasi awal, seed | be+fe | PM | — | must | FR-23 · ✅ selesai |
| 2 | Auth: login/logout/me + middleware peran | be | PM (fondasi di scaffold) | 1 | must | FR-22 · ✅ selesai |
| 3 | Halaman login + RequireAuth + layout navigasi | fe | A2 | 1 | must | FR-22 · ✅ kerangka |
| 4 | API pelanggan (CRUD + cari + pagination, normalisasi no. WA) | be | A3 | 2 | must | FR-01..03 |
| 5 | API layanan (CRUD owner, nonaktifkan bila dipakai) + `/options` | be | A3 | 2 | must | FR-04, FR-05 |
| 6 | API buat nota (hitung harga server, token, estimasi, log) | be | PM | 4, 5 | must | FR-06, BR-03, BR-13 |
| 7 | API daftar nota: cari/filter/urut/pagination + `queue` | be | A3 | 6 | must | FR-08, FR-10 |
| 8 | API detail/ubah/hapus nota + `allowedActions` | be | PM | 6 | must | FR-09, BR-08, BR-09 |
| 9 | API lanjut tahap (CAS + log) | be | PM | 6 | must | FR-12, BR-01, BR-02 |
| 10 | API serah terima + lunasi (**transaksi utama**) | be | PM | 9 | must | FR-14, BR-04..06 |
| 11 | Halaman pelanggan (daftar, detail, form) | fe | A2 | 3, 4 | must | FR-01..03 |
| 12 | Formulir nota baru (cari/daftar pelanggan, item, metode serah) + tombol WA | fe | A2 | 5, 6 | must | FR-06, FR-07 |
| 13 | Halaman daftar nota (cari, filter dari `/options`, urut, pagination) | fe | A2 | 7 | must | FR-08 |
| 14 | Halaman detail nota (tombol sesuai `allowedActions`, dialog serah terima, riwayat) | fe | A2 | 8, 9, 10 | must | FR-12..14 |
| 15 | Halaman Kerja Hari Ini (tab Cuci/Setrika/Antar/Siap Diambil) | fe | A2 | 7, 9 | must | FR-10, FR-11 |
| 16 | API tagihan bulanan (GET) + pelunasan (**transaksi**) | be | A3 (GET) + PM (POST) | 10 | must | FR-15, FR-16, BR-07, BR-11 |
| 17 | Halaman tagihan + pelunasan (centang nota) + tombol ingatkan WA | fe | A2 | 16 | must/should | FR-15..17 |
| 18 | API + halaman tracking publik `/t/:token` + simpan PDF | be+fe | A3 + A2 | 6 | must/should | FR-18, FR-19, BR-14 |
| 19 | API dashboard (groupBy) + halaman dashboard polling 30 detik | be+fe | A3 + A2 | 7 | must | FR-20, FR-21 |
| 20 | Halaman layanan (CRUD owner) | fe | A2 | 5 | must | FR-04 |
| 21 | Ganti password oleh owner (`/users`, halaman `/pengguna`) | be+fe | A3 + A2 | 2 | must | FR-25 |
| 22 | Unit test `order-flow.js` + naskah uji positif/negatif | be | PM | 9, 10 | must | §7 |
| 23 | README utama (analisis, ERD, cara jalan, kontribusi, screenshot, bukti uji) | be | PM + semua | 14–19 | must | Brief |
| 24 | Deploy VPS (Nginx, PM2, Certbot, Neon, cron `pg_dump`) | be+fe | PM | 23 | should | Phase 4 §10 |
| 25 | Grafik pendapatan | fe | A2 | 19 | could | FR-24 |

---

## 4. Jadwal (Sprint Tunggal 3,5 Hari)

**Sprint goal:** *Staf bisa mencatat nota sampai diserahkan dan lunas, pelanggan bisa melacak lewat token, pemilik bisa melunasi tagihan bulanan dan melihat dashboard. Semua aturan ditegakkan di backend.*

| Waktu | PM | Anggota 2 (FE) | Anggota 3 (BE) |
|---|---|---|---|
| **Jumat pagi** | #1 scaffold di-push, semua clone dan jalan di lokal, **sepakati §6 Phase 4 sebagai kontrak** | Pelajari kerangka, #3 | Setup Neon dev, #4 |
| **Jumat siang–malam** | #6, #8 | #11, #20 (pakai API #4/#5) | #5, #7 |
| **Sabtu** | #9, #10 | #12, #13, #14 | #18 (BE), #19 (BE), #21 (BE) |
| **Minggu s.d. 20.00** | #16 (POST), #22 | #15, #17, #18 (FE), #19 (FE), #21 (FE) | #16 (GET), bantu bug |
| **Minggu 20.00** | 🧊 **Feature freeze**: setelah ini hanya perbaikan bug | | |
| **Minggu malam** | Buat ≥11 nota lewat UI, jalankan naskah uji, #24 jika stabil | Screenshot semua halaman | Rekam bukti uji API |
| **Senin s.d. 11.00** | #23 README final, latihan demo | Bantu README | Bantu README |

**Titik kritis:** kontrak API (§6 Phase 4) harus disepakati Jumat pagi. Frontend boleh membuat halaman memakai data dummy berbentuk persis respons API, lalu menggantinya ke `fetch` begitu endpoint siap.

### 4.1 Rencana cadangan bila waktu habis
Potong berurutan: #25 → #24 (deploy setelah demo) → tombol ingatkan WA (#17 bagian should) → simpan PDF (#18 bagian should). **Jangan pernah memotong:** #9, #10, #16, #7, #19, karena semuanya ketentuan wajib brief.

---

## 5. Ketergantungan

```mermaid
flowchart LR
    I1[#1 Scaffold] --> I2[#2 Auth BE] --> I4[#4 Pelanggan] --> I6[#6 Buat nota]
    I2 --> I5[#5 Layanan] --> I6
    I6 --> I7[#7 Daftar nota] --> I15[#15 Kerja Hari Ini]
    I6 --> I8[#8 Detail/ubah/hapus] --> I14[#14 Detail FE]
    I6 --> I9[#9 Lanjut tahap] --> I10[#10 Serah terima] --> I16[#16 Tagihan] --> I17[#17 Tagihan FE]
    I10 --> I14
    I7 --> I19[#19 Dashboard]
    I6 --> I18[#18 Tracking publik]
    I19 --> I23[#23 README] --> I24[#24 Deploy]
```

---

## 6. Definition of Ready & Done

**Definition of Ready** (issue boleh mulai dikerjakan jika):
- Ada rujukan FR/BR, dan acceptance criteria-nya jelas di PRD.
- Endpoint dan bentuk respons sudah tertulis di Phase 4 §6.
- Issue yang menjadi dependensinya sudah di-merge, atau tersedia data dummy berbentuk sama.

**Definition of Done** (issue boleh ditutup jika):
- Acceptance criteria terpenuhi dan dicoba manual di browser HP (lebar 375 px) atau lewat request API.
- Aturan bisnis ditegakkan **di backend**, bukan hanya disembunyikan di UI.
- Error memakai format seragam `{ error: { code, message, fields? } }`, dan frontend menampilkan kondisi memuat, data kosong, error, serta pesan validasi.
- Aksi multi-record memakai `prisma.$transaction` dan menulis `OrderLog`.
- Tidak ada password/secret di kode. Perubahan skema disertai migrasi.
- PR di-review satu orang lain dan di-merge ke `main`. `npm test` (backend) dan `npm run build` (frontend) lulus.

---

## 7. Strategi Pengujian

| Level | Alat | Cakupan |
|---|---|---|
| Unit | `node --test` | `order-flow.js`: semua rute (cuci+setrika, cuci saja, setrika saja), handover, final. Normalisasi nomor WA. |
| API manual | Thunder Client / Postman / `curl` | Kasus positif & negatif di bawah, disimpan sebagai bukti (screenshot request + respons) |
| UI manual | Browser (HP + PC) | Alur utama end-to-end |
| Bukti data | Prisma Studio | Jumlah baris `Payment` dan `OrderLog` sebelum/sesudah aksi |

### 7.1 Naskah uji (bukti untuk README)

| ID | Skenario | Langkah | Hasil yang diharapkan |
|---|---|---|---|
| **P1** | Alur berhasil (brief) | Pelanggan baru LANGSUNG → nota 3 kg Cuci+Setrika + 1 Bedcover → Lanjut ×3 → Serah terima | Status DIAMBIL, LUNAS, 1 Payment = total, 5 log. Data tetap ada setelah reload. |
| **P2** | Cabang setrika saja | Nota hanya Setrika Saja → Lanjut | DITERIMA → DISETRIKA (melewati DICUCI) |
| **P3** | Cabang cuci saja | Nota Sepatu + Boneka → Lanjut ×2 | DITERIMA → DICUCI → SELESAI |
| **P4** | Pelunasan bulanan sebagian | Pelanggan BULANAN 3 nota final → hapus centang 1 → Lunasi | 2 nota LUNAS, 1 Payment = jumlah 2 total, 1 nota tetap di tagihan |
| **N1** | Ketuk ganda | Kirim `advance` dengan `fromStatus` lama | `409 STATUS_CHANGED`, status dan log tidak berubah |
| **N2** | Serah terima sebelum selesai | `handover` saat DICUCI | `409 NOT_READY` |
| **N3** | Serah terima dua kali (rollback) | `handover` dua kali pada nota yang sama | Request ke-2 `409`. **Jumlah baris Payment sama** sebelum dan sesudah request ke-2. |
| **N4** | Lunasi ulang | `POST /payments` untuk nota yang sudah LUNAS | `409`, tidak ada Payment baru |
| **N5** | Antar tanpa alamat | Nota ANTAR untuk pelanggan tanpa alamat | `400 ADDRESS_REQUIRED` |
| **N6** | Validasi form | Nota tanpa item / berat 0 | `400 VALIDATION_ERROR` dengan `fields`, tampil di bawah input |
| **N7** | Hak akses | Staf memanggil `DELETE /orders/:id` atau `/billing` | `403` |
| **N8** | Hapus nota terkunci | Hapus nota berstatus DICUCI | `409 ORDER_LOCKED` |
| **D1** | Dashboard cocok dengan data (brief) | Buat ≥11 nota (lebih dari 1 halaman) → bandingkan angka per status di dashboard dengan filter status di daftar nota (`totalItems`) | Angka sama, termasuk data di halaman 2 |
| **D2** | Dashboard otomatis | Buka dashboard di PC, majukan nota dari HP | Angka berubah ≤30 detik tanpa reload |
