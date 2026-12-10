# Phase 1 — Product Discovery: Laundry Management System

**Status:** v0.2, sebagian besar ambiguitas sudah terjawab, sisa pertanyaan di bagian 11 · **Tanggal:** 2026-12-10 (Kamis)
**Demo:** Senin, 14 Desember 2026, 13.00 (localhost) · **Tim:** 3 orang (anggota ke-4 keluar)
**Sumber:** *Brief Final Project Pemrograman Web.md*, *penilaian.md*, dan wawancara dengan PM yang juga anak pemilik laundry dan pernah bekerja langsung di sana.

**Legenda label**
- **[FAKTA]**: dari dokumen tugas, atau dari narasumber (PM, pelaku langsung di bisnis).
- **[ASUMSI]**: belum dikonfirmasi.
- **[REKOMENDASI]**: usulan desain.

> **Catatan validitas:** Narasumber hanya satu orang, yang juga pembuat produk. Pengetahuan domainnya kuat, tetapi ada risiko bias pembuat. **[REKOMENDASI]** Konfirmasi singkat (±5 menit) tiga aturan inti di bagian 6 ke pemilik (orang tua) dan satu staf, lalu kutip hasilnya di README. Ini cara murah untuk memperkuat kriteria Analisis Masalah (25 poin).

---

## 1. Konteks Bisnis [FAKTA]

- Laundry keluarga dengan satu outlet. Pemilik adalah orang tua PM.
- **Pengguna internal:** staf (lulusan SD, hanya memakai HP) dan pemilik (generasi *boomer*). PM juga mengakses dari PC.
- **Layanan:**

  | Layanan | Satuan | Lewat cuci? | Lewat setrika? |
  |---|---|---|---|
  | Cuci + setrika kiloan | kg | ✅ | ✅ |
  | Cuci lipat | kg | ✅ | ❌ |
  | Setrika saja | kg | ❌ | ✅ |
  | Bedcover, selimut | pcs | ✅ | ✅ |
  | Boneka, sepatu | pcs | ✅ | ❌ |
  | Karpet kecil / sedang / besar | pcs | ✅ | ❌ [ASUMSI] |

- **Satu nota bisa berisi campuran layanan.**
- **Jadwal harian:** pagi bersih-bersih sambil mulai mencuci → setrika → mencuci berhenti pukul 15.00 → pukul 15.00 staf mulai mengantar. Pengerjaan urut kedatangan, estimasi selesai 2–3 hari.
- **Pembayaran:** hanya dicatat sebagai status *Lunas / Belum lunas*.
  - Pelanggan **non-bulanan** membayar saat cucian diambil atau diantar, dan **cucian tidak diserahkan sebelum lunas**.
  - Pelanggan **bulanan** tagihannya diakumulasi. Jika lewat tempo, cucian baru **tetap diterima** dan pelanggan hanya diingatkan lewat WA.
- **Pelanggan baru** didaftarkan dengan nama, alamat (untuk pengantaran), dan nomor WA.
- **Nota masih ditulis manual.** PM ingin nota dikirim ke pelanggan agar tidak ada salah paham soal berat dan harga.

---

## 2. Masalah yang Diselesaikan

### 2.1 Masalah utama: pelanggan tidak tahu status cuciannya [FAKTA]
Pelanggan tidak tahu cuciannya sudah sampai tahap mana. Mereka **malu bertanya karena takut dianggap tidak sabar**, jadi informasi itu tidak pernah mereka dapat.

### 2.2 Masalah turunan
| # | Masalah | Siapa | Label |
|---|---|---|---|
| M2 | Nota kertas berpotensi memicu salah paham soal berat dan harga, dan pelanggan tidak punya salinannya | Pelanggan, pemilik | [FAKTA] |
| M3 | Staf dan pemilik perlu tahu **apa yang dicuci, disetrika, dan diantar hari ini** tanpa membongkar tumpukan nota | Staf, pemilik | [FAKTA] |
| M4 | Pemilik perlu tahu **pelanggan bulanan mana yang belum membayar** dan siapa yang sudah lewat tempo | Pemilik | [FAKTA] |
| M5 | Pelanggan tidak tahu kapan cuciannya selesai, sehingga harus datang atau bertanya | Pelanggan | [FAKTA] |

### 2.3 Problem statement

**Pelanggan laundry**
- **Saya adalah** pelanggan yang menitipkan cucian dan menunggu 2–3 hari.
- **Saya ingin** tahu kapan cucian saya selesai dan berapa yang harus saya bayar.
- **Tetapi** satu-satunya cara untuk tahu adalah bertanya ke laundry.
- **Karena** status cucian hanya diketahui orang di dalam toko, sedangkan nota saya hanya berupa kertas tulisan tangan.
- **Dampaknya:** saya malu bertanya karena takut dianggap tidak sabar. [FAKTA, dari narasumber]

**Staf dan pemilik**
- **Saya adalah** staf lulusan SD yang hanya memegang HP, atau pemilik yang sudah berumur.
- **Saya ingin** tahu pekerjaan hari ini, menyerahkan cucian ke orang yang benar, dan memastikan semua tagihan terbayar.
- **Tetapi** semua informasi itu ada di tumpukan nota kertas.
- **Karena** tidak ada catatan bersama yang tersusun per tahap pekerjaan dan status bayar.

**Pernyataan masalah final**
> **Pelanggan laundry butuh cara untuk mengetahui posisi cucian dan rincian tagihannya tanpa harus bertanya, karena saat ini status hanya diketahui orang di dalam toko dan nota hanya berupa kertas. Akibatnya pelanggan merasa sungkan bertanya. Pada saat yang sama, staf dan pemilik butuh daftar kerja harian dan daftar tagihan yang belum dibayar, yang selama ini hanya bisa diperoleh dengan membongkar nota.**

---

## 3. Proto-Persona

### 3.1 "Citra si Pelanggan" (primer, sumber masalah utama)
- **Konteks:** Pelanggan walk-in atau langganan yang menerima pesan WA dari laundry.
- **Pain:** Malu bertanya status, tidak punya salinan nota. [FAKTA]
- **Yang ingin dicapai:** Membuka satu tautan dari WA lalu melihat status, rincian, total, dan estimasi selesai.
- **Implikasi desain:** Halaman tracking **tanpa login**, ringan, bisa disimpan sebagai PDF.

### 3.2 "Sari si Staf" (primer, pengguna harian)
- **Konteks:** Lulusan SD, hanya memakai HP. [FAKTA]
- **Pain:** Menentukan pekerjaan berikutnya, mencatat nota, menyerahkan cucian ke orang yang benar.
- **Implikasi desain:** *Mobile-first*, tombol besar, bahasa sehari-hari, ikon dan warna untuk tiap status, **satu tombol "Lanjut ke tahap berikutnya"**, input berat dengan tombol +/−, dan pencarian pelanggan cukup lewat nama atau nomor WA.

### 3.3 "Pak/Bu Pemilik" (sekunder)
- **Konteks:** Generasi *boomer*, memantau operasional dan uang. [FAKTA]
- **Pain:** Tidak tahu siapa yang belum membayar tagihan bulanan dan siapa yang sudah lewat tempo.
- **Implikasi desain:** Dashboard dengan angka besar (bukan tabel rumit), daftar tunggakan, dan tombol "Ingatkan via WA".

---

## 4. Stakeholder

| Stakeholder | Kepentingan | Pengaruh | Interaksi |
|---|---|---|---|
| Pelanggan | Tahu status dan total, tidak sungkan | Sedang | Tautan tracking (tanpa login), pesan WA |
| Staf | Daftar kerja jelas, input mudah | Tinggi (pengguna harian) | HP |
| Pemilik (orang tua PM) | Tagihan terbayar, operasional terpantau | Tinggi (penentu aturan) | HP / PC |
| Dosen / asisten | Rubrik terpenuhi, setiap anggota paham kode | **Penentu nilai** | Demo, README, bukti uji |
| Tim (3 orang) | Selesai sebelum Senin 13.00 | — | — |

---

## 5. Product Vision

> **Untuk** laundry kiloan keluarga dan pelanggannya,
> **yang** selama ini mengandalkan nota kertas dan ingatan staf,
> **Laundry Tracker** adalah aplikasi web yang **memberi setiap cucian satu tautan nota digital** berisi status pengerjaan dan tagihannya,
> **serta memberi staf dan pemilik daftar kerja harian dan daftar tagihan** dengan tampilan sesederhana mungkin.
> **Berbeda dengan** nota kertas, pelanggan bisa memantau tanpa bertanya dan setiap perubahan status serta pembayaran tercatat.

---

## 6. Aturan Bisnis Inti (Hasil Discovery)

Bagian ini menjadi bahan utama Phase 2.

### 6.1 Alur status per nota, dengan percabangan nyata [FAKTA → REKOMENDASI]
Status melekat pada **nota**. **Rute dihitung dari isi nota yang tersimpan:**
- Jika ada item yang perlu dicuci, nota melewati *Dicuci*.
- Jika ada item yang perlu disetrika, nota melewati *Disetrika*.

```
Diterima ──(ada item perlu cuci?)──ya──► Dicuci ──(ada item perlu setrika?)──ya──► Disetrika ──► Selesai
    │                                       └──────────────tidak───────────────────────────────►┘    │
    └──tidak (semua "setrika saja")──► Disetrika                                                     │
                                                                  ┌──(metode serah)──────────────────┘
                                                                  ├─ ambil sendiri ──► Diambil
                                                                  └─ diantar ───────► Diantar
```
- **Percabangan 1 dan 2:** jenis layanan di dalam nota (data tersimpan).
- **Percabangan 3:** metode serah, yaitu diambil sendiri atau diantar.
- **Total status:** Diterima, Dicuci, Disetrika, Selesai, Diambil, Diantar (≥4 ✅).

### 6.2 Aturan yang memenuhi ketentuan brief
| Ketentuan brief | Aturan di bisnis ini | Label |
|---|---|---|
| Batasi perpindahan status | Status hanya boleh maju ke **tahap berikutnya pada rute nota tersebut**. Tidak boleh mundur atau melompat. Nota yang hanya berisi "setrika saja" ditolak jika dipindah ke *Dicuci*. | FAKTA (urutan kerja) → REKOMENDASI (penegakan) |
| Periksa batas berdasarkan data tersimpan | Nota **non-bulanan** tidak bisa ditandai *Diambil/Diantar* sebelum *Lunas*. Harga dan total **dihitung server dari harga layanan tersimpan** (bukan dikirim dari HP). Status lewat tempo dihitung dari tanggal tagihan tersimpan. | FAKTA (aturan bayar) |
| Cegah tindakan ganda/bertentangan | Ketukan ganda pada "Lanjut tahap" tidak memajukan status dua kali. Nota yang sudah *Lunas* tidak bisa dilunasi lagi. Nota yang sudah diserahkan tidak bisa diubah isinya. | REKOMENDASI (relevan karena pengguna tidak terbiasa dengan HP) |
| Transaksi DB multi-record + log | **(a) Serahkan + lunasi** (non-bulanan): status → *Diambil/Diantar*, status bayar → *Lunas*, catat pembayaran, catat log, semuanya dalam satu transaksi. **(b) Lunasi tagihan bulanan:** semua nota belum lunas milik pelanggan pada periode tersebut → *Lunas*, buat satu record pembayaran, catat log. | REKOMENDASI |
| Induk–detail | Nota → Item nota | FAKTA (satu nota bisa berisi campuran layanan) |
| Many-to-many | Nota ↔ Layanan melalui Item nota (berat/jumlah, harga snapshot) | REKOMENDASI |

> **Catatan jujur tentang "batas":** Bisnis ini tidak punya batas kuantitas seperti stok di contoh brief, dan kita **tidak akan mengarangnya**. Batas yang kita pakai adalah aturan nyata "tidak diserahkan sebelum lunas" serta perhitungan total dan tempo dari data tersimpan. Saat demo, jelaskan pilihan ini secara eksplisit karena penguji kemungkinan akan menanyakannya.

---

## 7. Keputusan Desain dari Discovery

| # | Kebutuhan PM | Kendala | Keputusan [REKOMENDASI] |
|---|---|---|---|
| K1 | Notifikasi WA otomatis | API resmi butuh verifikasi Meta dan berbayar. Library tidak resmi melanggar ToS, nomor bisa diblokir, dan tidak stabil saat demo. | Tombol **"Kirim WA"** membuka `wa.me/<nomor>?text=<pesan terisi>`, lalu staf menekan kirim. Muncul saat nota dibuat, saat status *Selesai*, dan pada daftar tunggakan. |
| K2 | **Nota PDF dikirim lewat WA** | `wa.me` **tidak bisa melampirkan file**. Melampirkan PDF butuh API WA. | **Tautan tracking = nota digital.** Halaman yang sama menampilkan rincian item, berat, harga, total, status bayar, estimasi selesai, dan status cucian, ditambah tombol **"Simpan PDF"** (fitur cetak browser, tanpa library). Satu tautan menyelesaikan M1, M2, dan M5 sekaligus. |
| K3 | Pengguna lulusan SD dan *boomer* | — | Mobile-first, satu tugas per layar, tombol besar, bahasa sehari-hari, warna per status, konfirmasi sebelum aksi yang tidak bisa dibatalkan |
| K4 | Daftar kerja hari ini | — | Tiga tab antrean: **Cuci** (status *Diterima* yang perlu cuci), **Setrika**, dan **Antar** (*Selesai* + diantar). Diurutkan dari yang paling lama masuk. |
| K5 | Token tracking | Token berurutan bisa ditebak dan membocorkan nama serta alamat pelanggan lain | Token acak yang tidak bisa ditebak. Halaman publik **tidak menampilkan alamat atau nomor WA**. |

| K6 | **Deploy untuk dipakai nyata oleh pemilik** (VPS + domain, budget Rp100–200 ribu untuk 3 bulan) [FAKTA] | Brief mewajibkan demo di **localhost**. Deploy berarti data pelanggan asli (nama, alamat, nomor WA) ada di internet. | Demo Senin tetap di localhost. Deploy dilakukan **setelah alur inti stabil** (target Minggu malam, atau setelah demo). Akibatnya **login naik ke Must**, dan HTTPS, backup DB, serta password tidak boleh di-hardcode. |

> ⚠️ **Kendala demo localhost:** tautan tracking yang berisi `localhost` **tidak bisa dibuka dari HP pelanggan**. Untuk demo, buka tautan di PC yang sama, atau jalankan frontend di IP LAN laptop (HP dan laptop di Wi-Fi yang sama). Siapkan ini sebelum Senin.

---

## 8. Success Metrics

### 8.1 Metrik bisnis (untuk analisis di README, tidak diukur saat demo)
| Objective | Metrik |
|---|---|
| Pelanggan tidak perlu bertanya | Jumlah pertanyaan status lewat chat per minggu turun |
| Tidak ada salah paham nota | Jumlah komplain berat atau harga |
| Tagihan bulanan terkendali | Jumlah tagihan lewat tempo, rata-rata keterlambatan bayar |

### 8.2 Kriteria yang dibuktikan saat demo
| # | Kriteria | Jenis uji |
|---|---|---|
| S1 | Nota campuran (kiloan + bedcover + setrika saja) dibuat dari HP dan berjalan sampai *Diantar*. Data tersimpan. | Positif |
| S2 | Nota yang hanya berisi "setrika saja" langsung ke *Disetrika* (melewati *Dicuci*) | Positif (percabangan) |
| S3 | Nota non-bulanan yang belum lunas ditolak saat ditandai *Diambil* (status tetap *Selesai*) | Negatif |
| S4 | "Lanjut tahap" yang dikirim dua kali hanya memajukan satu tahap | Negatif |
| S5 | Pelunasan bulanan gagal di tengah jalan → tidak ada nota yang berubah (rollback) | Negatif |
| S6 | Angka dashboard = hitungan manual seluruh nota yang cocok dengan filter, termasuk di halaman lain | Wajib brief |

---

## 9. Risiko

| # | Risiko | Dampak | Mitigasi |
|---|---|---|---|
| R1 | **Waktu: ±3,5 hari, mulai dari nol, 3 orang** | Sangat tinggi | Scope MVP ketat. Fase 2–5 dipadatkan menjadi hari ini. Coding Jumat–Minggu. Senin pagi hanya untuk uji, README, dan screenshot. |
| R2 | Staf lupa memperbarui status → tracking pelanggan salah | Tinggi | Update satu ketukan dari tab antrean |
| R3 | Status bayar ditandai lunas padahal uang belum diterima (salah ketuk) | Sedang | Dialog konfirmasi berisi nominal total. Log mencatat siapa dan kapan. |
| R4 | Kebocoran data pribadi lewat token | Sedang | K5 |
| R5 | Demo tracking gagal karena `localhost` | Tinggi saat demo | Catatan di bagian 7 |
| R6 | Anggota tidak paham kode anggota lain (25 poin individu) | Tinggi | Semua anggota wajib memahami alur "serahkan + lunasi" end-to-end |
| R7 | Tim 3 orang sementara brief menyebut 4 | Rendah | Jelaskan di README bagian kontribusi |

---

## 10. Gambaran MVP Awal (Final di Phase 2)

| Prioritas | Item |
|---|---|
| **Must** | Daftar/cari pelanggan (baru dan lama) · CRUD layanan · Buat nota campuran · Tautan tracking/nota digital · Alur status bercabang + validasi backend · Tab antrean Cuci/Setrika/Antar · Serahkan + lunasi (transaksi) · Daftar tagihan bulanan + lunasi bulanan (transaksi) · Daftar nota dengan cari/filter/urut/pagination · Dashboard auto-refresh · Tombol `wa.me` · Seed, ERD, migrasi |
| **Must (karena deploy)** | Login dua peran (Pemilik, Staf) · HTTPS · Backup DB |
| **Should** | Deploy ke VPS + domain · Simpan PDF · Tombol pengingat WA untuk tunggakan |
| **Could** | Grafik pendapatan harian/bulanan |
| **Won't (MVP)** | WA otomatis/API · Lampiran PDF via WA · Booking antar/jemput · Pelacakan kurir · Pengeluaran · Multi-cabang · Pembatalan nota (belum dikonfirmasi) |

---

## 11. Pertanyaan Tersisa (Semua Punya Default, Tidak Memblokir)

| # | Pertanyaan | Default jika tidak dijawab |
|---|---|---|
| Q1 | Tagihan bulanan: periodenya bulan kalender? Jatuh tempo tanggal berapa? | Per bulan kalender, jatuh tempo **tanggal 10 bulan berikutnya** |
| Q2 | Status "pelanggan bulanan" melekat pada pelanggan atau dipilih per nota? | Melekat pada pelanggan, diatur saat pendaftaran |
| Q3 | Apakah ada layanan jemput (cucian diambil dari rumah)? | Tidak ada di sistem. Cucian dicatat saat tiba di toko. |
| Q4 | Apakah nota bisa dibatalkan? | Tidak ada di MVP |
| Q5 | Estimasi selesai ditampilkan sebagai? | Tanggal masuk **+3 hari** (batas atas, aman untuk janji ke pelanggan) |
| Q6 | Apakah bedcover, selimut, dan karpet juga disetrika? | Tidak |
| Q7 | Daftar harga sebenarnya? | Harga contoh di seed. Kirim harga asli jika ingin demo lebih meyakinkan. |
| Q8 | Perlu login? | Ya, sederhana: Pemilik dan Staf |
