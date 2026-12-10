# Phase 2 — Product Requirements (PRD): Laundry Tracker

**Status:** v0.1 · **Tanggal:** 2026-12-10 · **Demo:** Senin 14 Des 2026, 13.00 (localhost) · **Deploy:** Opsi A (VPS + domain `.my.id` + Neon), setelah alur inti stabil
**Rujukan:** Masalah, persona, stakeholder, dan risiko ada di [01-product-discovery.md](01-product-discovery.md). Bagian tersebut tidak diulang di sini.
**Label:** [FAKTA] = dari narasumber atau brief · [ASUMSI] = default yang boleh dikoreksi · [REKOMENDASI] = keputusan desain.

---

## 1. Ringkasan

Kami membangun aplikasi web untuk laundry keluarga yang memberi **setiap nota satu tautan tracking**. Tautan itu sekaligus menjadi nota digital, sehingga pelanggan bisa memantau cucian tanpa merasa sungkan bertanya. Bagi staf (pengguna HP) dan pemilik, aplikasi menyediakan **daftar kerja harian** (cuci, setrika, antar) dan **daftar tagihan bulanan**. Pembayaran dicatat sebagai status Lunas/Belum lunas. Serah terima dan pelunasan dijalankan sebagai transaksi database yang tercatat di log.

---

## 2. Glosarium (Wajib Dipakai Konsisten di Kode dan UI)

| Istilah | Arti | Nama di kode |
|---|---|---|
| Pelanggan | Orang yang menitipkan cucian | `Customer` |
| Tipe bayar | `LANGSUNG` (bayar saat serah terima) atau `BULANAN` (diakumulasi) | `paymentType` |
| Layanan | Jenis jasa beserta satuan, harga, dan tahap yang dilewati | `Service` |
| Nota | Satu kali penitipan cucian (induk) | `Order` |
| Item nota | Satu baris layanan dalam nota: jumlah/berat × harga | `OrderItem` |
| Token | Kode acak untuk tautan tracking publik | `trackingToken` |
| Metode serah | `AMBIL` (diambil sendiri) atau `ANTAR` (diantar staf) | `handoverMethod` |
| Serah terima | Aksi menyerahkan cucian (status akhir *Diambil/Diantar*) | `handover` |
| Pembayaran | Catatan pelunasan untuk satu nota atau satu tagihan bulanan | `Payment` |
| Log | Catatan setiap perubahan penting: siapa, kapan, dari apa ke apa | `OrderLog` |

---

## 3. Peran dan Hak Akses

Karena aplikasi akan di-deploy, login wajib (lihat Phase 1, K6).

| Kemampuan | Staf | Pemilik | Publik (token) |
|---|:-:|:-:|:-:|
| Daftar/cari/ubah pelanggan | ✅ | ✅ | — |
| Kelola layanan dan harga | ❌ | ✅ | — |
| Buat nota, ubah isi nota (selama *Diterima*) | ✅ | ✅ | — |
| Majukan status, serah terima + lunasi (pelanggan LANGSUNG) | ✅ | ✅ | — |
| Lunasi tagihan bulanan | ❌ | ✅ | — |
| Hapus nota salah input (selama *Diterima*) | ❌ | ✅ | — |
| Dashboard dan daftar tagihan | Ringkas (tanpa uang) [ASUMSI] | ✅ penuh | — |
| Lihat nota digital/status via token | — | — | ✅ |

[ASUMSI] Pemilik saja yang boleh menghapus nota, mengubah harga, dan melunasi tagihan bulanan, karena ketiganya menyangkut uang.

---

## 4. Alur Status dan Aturan Bisnis

### 4.1 Data layanan yang menentukan rute

Setiap `Service` punya dua penanda: `needsWash` dan `needsIron`. Seed awal [FAKTA untuk jenis, ASUMSI untuk harga]:

| Layanan | Satuan | needsWash | needsIron |
|---|---|:-:|:-:|
| Cuci + Setrika | KG | ✅ | ✅ |
| Cuci Lipat | KG | ✅ | ❌ |
| Setrika Saja | KG | ❌ | ✅ |
| Bedcover | PCS | ✅ | ✅ |
| Selimut | PCS | ✅ | ✅ |
| Boneka | PCS | ✅ | ❌ |
| Sepatu | PCS | ✅ | ❌ |
| Karpet {Kecil, Sedang, Besar} × {Ringan, Sedang, Berat}, yaitu **9 baris layanan**, mis. "Karpet Besar – Kotor Berat" | PCS | ✅ | ❌ [ASUMSI] |

> **Keputusan [REKOMENDASI]:** Harga karpet tergantung ukuran dan tingkat kotor [FAKTA]. Setiap kombinasi dijadikan **baris layanan tersendiri**, bukan tabel varian/biaya tambahan. Skema tidak berubah, staf cukup memilih satu baris, dan harga tetap tersimpan sebagai snapshot. Konsekuensinya, dropdown punya 9 baris karpet, sehingga UI memakai pencarian/kelompok "Karpet" agar tetap mudah dipilih.

**Harga seed** [ASUMSI, berdasarkan harga pasar 2025–2026, bisa diubah pemilik lewat menu Layanan]:

| Layanan | Harga | Dasar |
|---|---|---|
| Cuci + Setrika | Rp8.000/kg | Laundry reguler Jakarta naik dari Rp7.000 ke Rp8.000/kg (Mei 2026) |
| Cuci Lipat | Rp6.000/kg | Cuci kering ±Rp7.000/kg (Surabaya). Dibuat lebih murah dari cuci + setrika. |
| Setrika Saja | Rp5.000/kg | Tanpa sumber. Perkiraan di bawah harga cuci lipat. |
| Bedcover | Rp35.000/pcs | Rp25–35 ribu (Singkawang), Rp35 ribu (Ciputat) |
| Selimut | Rp20.000/pcs | Tanpa sumber. Perkiraan di bawah harga bedcover. |
| Boneka | Rp15.000/pcs | Rp5–30 ribu tergantung ukuran |
| Sepatu | Rp30.000/pcs | Rp15–35 ribu (Singkawang). Laundry premium Rp55–70 ribu. |
| Karpet Kecil (±2 m²): Ringan / Sedang / Berat | Rp30.000 / Rp40.000 / Rp45.000 | Pasar menghitung karpet per m² (±Rp17.500–25.000/m²). Dikonversi ke ukuran, lalu tingkat kotor ×1 / ×1,25 / ×1,5 (dibulatkan). |
| Karpet Sedang (±3–4 m²): Ringan / Sedang / Berat | Rp60.000 / Rp75.000 / Rp90.000 | sda |
| Karpet Besar (±5–6 m²): Ringan / Sedang / Berat | Rp100.000 / Rp125.000 / Rp150.000 | sda |

Validasi: setiap layanan harus `needsWash` atau `needsIron` (minimal salah satu bernilai true).

### 4.2 Tabel transisi (ditegakkan di backend)

`next(order)` dihitung dari **item yang tersimpan**. Nilai dari client tidak dipakai.

| Dari | Ke | Syarat | Aksi |
|---|---|---|---|
| — | `DITERIMA` | Nota dibuat dengan ≥1 item | Buat nota |
| `DITERIMA` | `DICUCI` | Ada item `needsWash` | Lanjut tahap |
| `DITERIMA` | `DISETRIKA` | **Tidak ada** item `needsWash` | Lanjut tahap (cabang 1) |
| `DICUCI` | `DISETRIKA` | Ada item `needsIron` | Lanjut tahap |
| `DICUCI` | `SELESAI` | **Tidak ada** item `needsIron` | Lanjut tahap (cabang 2) |
| `DISETRIKA` | `SELESAI` | — | Lanjut tahap |
| `SELESAI` | `DIAMBIL` | `handoverMethod = AMBIL` | Serah terima (cabang 3) |
| `SELESAI` | `DIANTAR` | `handoverMethod = ANTAR` | Serah terima (cabang 3) |

`DIAMBIL` dan `DIANTAR` adalah status final. Tidak ada transisi mundur.

### 4.3 Aturan bisnis

| ID | Aturan | Jenis (brief) | Label |
|---|---|---|---|
| **BR-01** | Status hanya boleh berpindah sesuai tabel 4.2. Request transisi lain ditolak `409`. | Batasi perpindahan status | REKOMENDASI |
| **BR-02** | Request "lanjut tahap" wajib menyertakan `fromStatus` (status yang dilihat pengguna). Update hanya terjadi jika status di DB masih sama. Jika berbeda (ketuk ganda, dua HP), request ditolak `409` dan tidak ada yang berubah. | Cegah tindakan ganda | REKOMENDASI |
| **BR-03** | Harga satuan dan subtotal **dihitung server** dari harga `Service` yang tersimpan, lalu disalin ke `OrderItem` (snapshot). Perubahan harga tidak memengaruhi nota lama. | Periksa berdasarkan data tersimpan | REKOMENDASI |
| **BR-04** | Serah terima hanya boleh jika status = `SELESAI`. | Batasi perpindahan status | FAKTA |
| **BR-05** | Pelanggan `LANGSUNG`: serah terima **sekaligus** melunasi nota. Status final, `paymentStatus = LUNAS`, record `Payment` (jumlah = total tersimpan), dan log dibuat dalam **satu transaksi DB**. Jika salah satu gagal, semuanya batal. Cucian tidak pernah diserahkan dalam keadaan belum lunas. | Transaksi + batas | FAKTA (aturan) / REKOMENDASI (mekanisme) |
| **BR-06** | Pelanggan `BULANAN`: serah terima tidak melunasi. Nota **selalu** tetap `BELUM_LUNAS` dan masuk tagihan bulanan. Tidak ada opsi bayar tunai per nota. | — | FAKTA |
| **BR-07** | Pelunasan bulanan oleh pemilik. Layar tagihan menampilkan semua nota BELUM_LUNAS milik pelanggan pada periode itu, **semuanya tercentang secara default** (lunasi sekaligus). Pemilik boleh menghapus centang beberapa nota (pembayaran sebagian nota). Request mengirim `orderIds`. Server memvalidasi **setiap** nota: milik pelanggan tersebut, pelanggan BULANAN, status final (sudah diserahkan), BELUM_LUNAS. Jika ada satu saja yang tidak valid, seluruh request ditolak `409`. Jika valid, dalam **satu transaksi**: semua nota → LUNAS, satu `Payment` (jumlah = Σ total tersimpan, bukan nilai dari client), dan log per nota. Pelunasan ulang ditolak karena nota sudah LUNAS. | Transaksi + cegah ganda + batas data tersimpan | FAKTA (cara bayar) / REKOMENDASI (mekanisme) |
| **BR-08** | Isi nota (item, berat, metode serah) hanya boleh diubah selama status `DITERIMA`. Setelahnya ditolak `409`. Metode serah boleh diubah sampai sebelum serah terima. | Cegah tindakan bertentangan | ASUMSI |
| **BR-09** | Nota hanya boleh dihapus selama `DITERIMA` (salah input), dan hanya oleh pemilik. | Cegah tindakan bertentangan | ASUMSI |
| **BR-10** | Nota `LUNAS` tidak bisa dilunasi lagi. Nota final tidak bisa diubah statusnya. | Cegah tindakan ganda | REKOMENDASI |
| **BR-11** | Tagihan bulanan **lewat tempo** jika hari ini > jatuh tempo periode dan masih ada nota BELUM_LUNAS. Pelanggan tetap dilayani dan hanya diingatkan lewat WA. | Batas berbasis data tersimpan (tanggal) | FAKTA (perlakuan) / ASUMSI (tanggal jatuh tempo: tgl 10 bulan berikutnya) |
| **BR-12** | `ANTAR` hanya boleh dipilih jika pelanggan punya alamat tersimpan. | Periksa data tersimpan | REKOMENDASI |
| **BR-13** | Estimasi selesai = tanggal masuk + 3 hari, dihitung saat nota dibuat. | — | ASUMSI (narasumber: 2–3 hari) |
| **BR-14** | Token tracking: string acak ≥ 10 karakter, unik, dibuat server. Halaman publik **tidak menampilkan** alamat dan nomor WA. | Keamanan | REKOMENDASI |
| **BR-15** | Setiap perubahan status, pelunasan, perubahan isi nota, dan penghapusan dicatat di `OrderLog` (user, waktu, aksi, nilai lama → baru). | Log | REKOMENDASI |

**Definisi periode tagihan [ASUMSI]:** nota masuk tagihan bulan **tanggal nota dibuat** (bulan kalender).

---

## 5. Functional Requirements

| ID | Requirement | Prioritas |
|---|---|---|
| **Pelanggan** | | |
| FR-01 | Cari pelanggan dengan nama atau nomor WA (ketik sebagian) saat membuat nota | Must |
| FR-02 | Daftarkan pelanggan baru: nama*, nomor WA*, alamat, tipe bayar* (default LANGSUNG). Nomor WA unik. | Must |
| FR-03 | Lihat dan ubah pelanggan. Daftar pelanggan dengan pencarian dan pagination. | Must |
| **Layanan** | | |
| FR-04 | CRUD layanan oleh pemilik: nama, satuan (KG/PCS), harga, needsWash, needsIron, aktif. Layanan yang sudah dipakai di nota hanya bisa **dinonaktifkan**, tidak dihapus. | Must |
| FR-05 | Dropdown dan pilihan layanan diambil dari API (hanya yang aktif) | Must |
| **Nota** | | |
| FR-06 | Buat nota: pilih pelanggan → tambah ≥1 item (layanan + berat/jumlah) → metode serah → simpan. Server menghitung total, token, dan estimasi. | Must |
| FR-07 | Setelah disimpan, tampilkan tombol **"Kirim WA"** (`wa.me`) berisi ringkasan dan tautan tracking | Must |
| FR-08 | Halaman detail nota `/nota/:id`: item, total, status, status bayar, riwayat log, tombol aksi yang **hanya muncul jika diizinkan** | Must |
| FR-09 | Ubah isi nota (BR-08), hapus nota (BR-09) | Must (CRUD) |
| FR-10 | **Daftar nota** (endpoint utama) dengan: pencarian (kode nota, nama, nomor WA) · filter (status, status bayar, metode serah, tipe bayar, rentang tanggal) · urut (tanggal masuk, estimasi selesai, total) · pagination | Must (brief) |
| **Operasional** | | |
| FR-11 | Layar **Kerja Hari Ini** dengan 3 tab: *Cuci* (DITERIMA + perlu cuci), *Setrika* (DICUCI + perlu setrika, atau DITERIMA + setrika saja), *Antar* (SELESAI + ANTAR). Diurutkan dari yang paling lama masuk. Tab *Siap Diambil* (SELESAI + AMBIL). | Must |
| FR-12 | Tombol satu ketuk **"Lanjut: <tahap berikutnya>"** di kartu nota (BR-01, BR-02) | Must |
| FR-13 | Saat nota menjadi SELESAI, tampilkan tombol "Kirim WA: cucian selesai" | Must |
| FR-14 | Serah terima dengan dialog konfirmasi yang menampilkan total yang harus dibayar (LANGSUNG). BR-04 s.d. BR-06. | Must |
| **Tagihan** | | |
| FR-15 | Daftar tagihan bulanan per pelanggan per periode: jumlah nota, total, jatuh tempo, penanda *lewat tempo* | Must |
| FR-16 | Lunasi tagihan bulanan (BR-07) | Must |
| FR-17 | Tombol "Ingatkan via WA" pada tagihan lewat tempo | Should |
| **Publik** | | |
| FR-18 | Halaman `/t/:token` (tanpa login): status visual (langkah-langkah), rincian item, total, status bayar, estimasi selesai | Must |
| FR-19 | Tombol "Simpan PDF" di halaman token (cetak browser) | Should |
| **Dashboard** | | |
| FR-20 | Dashboard: jumlah nota per status, nota masuk hari ini, uang diterima hari ini dan bulan ini, total tagihan belum lunas, jumlah pelanggan lewat tempo. Filter rentang tanggal. **Angka dihitung dari seluruh data (agregasi di DB), bukan dari halaman daftar.** | Must (brief) |
| FR-21 | Dashboard diperbarui otomatis setiap 30 detik (polling) | Must (brief) |
| **Akun** | | |
| FR-22 | Login (username + password) dengan peran STAF/PEMILIK. Sesi bertahan agar pengguna tidak perlu sering login. | Must |
| FR-23 | **Satu seed untuk production** [FAKTA, keputusan PM]: 1 akun pemilik, 1 akun staf, dan **daftar layanan asli laundry** (§4.1). Layanan tetap bisa diubah pemilik lewat FR-04. Seed bersifat idempoten (aman dijalankan ulang, tidak menggandakan data). Tidak ada pelanggan/nota contoh, karena data uji dibuat lewat UI saat pengujian. | Must |
| FR-24 | Grafik pendapatan harian/bulanan | Could |
| FR-25 | **Pengaturan password hanya oleh pemilik (admin)** [FAKTA]: pemilik bisa mengganti password dirinya dan staf. Staf tidak bisa mengganti password. | Must |

---

## 6. User Stories Kunci + Acceptance Criteria

Hanya alur yang memuat aturan bisnis yang ditulis lengkap. Halaman CRUD biasa cukup mengikuti FR.

**US-01 · Buat nota campuran** (FR-06, BR-03, BR-13, BR-14)
Sebagai staf, saya ingin mencatat cucian yang berisi beberapa layanan dalam satu nota, supaya pelanggan menerima satu tautan berisi rincian lengkap.
- **Given** pelanggan "Bu Ani" (LANGSUNG) · **When** staf menambah 3 kg Cuci+Setrika, 1 Bedcover, 2 kg Setrika Saja, lalu menyimpan · **Then** nota tersimpan berstatus DITERIMA, total = Σ(harga tersimpan × jumlah), estimasi = hari ini + 3, token acak terbentuk, dan tombol Kirim WA muncul.
- **Given** item kosong atau berat ≤ 0 · **When** disimpan · **Then** API `400` dengan pesan per field, dan formulir menampilkannya.
- **Given** client mengirim harga palsu · **Then** server mengabaikannya dan memakai harga tersimpan.

**US-02 · Lanjut tahap sesuai rute** (FR-12, BR-01, BR-02)
Sebagai staf, saya ingin memajukan cucian dengan satu ketukan, supaya pelanggan melihat status terbaru.
- **Given** nota berisi Cuci+Setrika di DITERIMA · **When** "Lanjut" · **Then** DICUCI → DISETRIKA → SELESAI, masing-masing tercatat di log.
- **Given** nota berisi **hanya Setrika Saja** · **When** "Lanjut" dari DITERIMA · **Then** status langsung DISETRIKA *(cabang 1)*.
- **Given** nota berisi **hanya Cuci Lipat** · **When** "Lanjut" dari DICUCI · **Then** status langsung SELESAI *(cabang 2)*.
- **Given** request yang sama dikirim dua kali dengan `fromStatus = DITERIMA` · **Then** request pertama sukses, kedua `409` "Status sudah berubah", dan nota hanya maju satu tahap.
- **Given** request meminta lompat DITERIMA → SELESAI · **Then** `409`, status tidak berubah.

**US-03 · Serah terima + lunasi (pelanggan LANGSUNG)** (FR-14, BR-04, BR-05)
Sebagai staf, saya ingin menyerahkan cucian dan mencatat pembayaran sekaligus, supaya tidak ada cucian keluar tanpa dibayar.
- **Given** nota SELESAI, metode AMBIL, BELUM_LUNAS · **When** staf mengonfirmasi "Serahkan & terima Rp X" · **Then** status DIAMBIL, LUNAS, 1 Payment Rp X, dan log tercatat.
- **Given** nota masih DISETRIKA · **When** serah terima · **Then** `409`, tidak ada record yang berubah.
- **Given** nota sudah DIAMBIL · **When** serah terima dikirim lagi · **Then** `409`, tidak ada Payment kedua.
- **Given** pembuatan Payment gagal di tengah transaksi · **Then** status tetap SELESAI dan BELUM_LUNAS (rollback). *(Diuji dengan memicu error, lihat Phase 5.)*

**US-04 · Serah terima pelanggan BULANAN** (BR-06)
- **Given** nota SELESAI milik pelanggan BULANAN, metode ANTAR · **When** serah terima · **Then** status DIANTAR, tetap BELUM_LUNAS, dan nota muncul di tagihan bulan tersebut.

**US-05 · Lunasi tagihan bulanan** (FR-16, BR-07)
Sebagai pemilik, saya ingin melunasi semua nota bulanan pelanggan dalam satu aksi.
- **Given** "Kos Melati" punya 4 nota BELUM_LUNAS di November, total Rp Y · **When** pemilik menekan "Lunasi November" · **Then** keempat nota LUNAS, 1 Payment Rp Y, dan log untuk tiap nota, dalam satu transaksi.
- **Given** 4 nota tercentang, lalu pemilik menghapus centang 1 nota · **When** "Lunasi" · **Then** 3 nota LUNAS, Payment = jumlah total 3 nota, dan 1 nota tetap muncul di tagihan.
- **Given** request berisi nota yang sudah LUNAS, nota milik pelanggan lain, atau nota yang belum diserahkan · **Then** `409` dan tidak ada nota yang berubah.
- **Given** tagihan November sudah lunas · **When** dilunasi lagi · **Then** `409` "Tidak ada tagihan yang belum lunas".
- **Given** salah satu update gagal · **Then** tidak ada satu pun nota yang berubah.
- **Given** pengguna berperan STAF · **Then** `403`.

**US-06 · Pelanggan cek status via token** (FR-18)
- **Given** tautan `/t/<token>` yang valid · **Then** tampil langkah status sesuai rute nota (nota "setrika saja" tidak menampilkan langkah Cuci), rincian, total, status bayar, estimasi, **tanpa** alamat dan nomor WA.
- **Given** token salah · **Then** pesan "Nota tidak ditemukan" (`404`).

**US-07 · Kerja hari ini** (FR-11)
- **Given** ada nota di berbagai status · **Then** tiap tab hanya berisi nota yang sesuai syarat FR-11, urut dari yang paling lama masuk. Tab kosong menampilkan "Tidak ada pekerjaan".

**US-08 · Dashboard cocok dengan data** (FR-20, FR-21)
- **Given** 25 nota dengan filter November, sementara daftar menampilkan 10 per halaman · **Then** angka per status di dashboard = hitungan seluruh 25 nota, bukan 10. Dashboard berubah sendiri ≤30 detik setelah ada status yang dimajukan dari HP lain.

---

## 7. Non-Functional Requirements

| ID | Requirement |
|---|---|
| NFR-01 · Kemudahan | Mobile-first (lebar 360 px). Tombol aksi ≥ 48 px. Bahasa Indonesia sehari-hari, tanpa istilah teknis. Warna dan ikon konsisten per status. Satu aksi utama per layar. Konfirmasi untuk serah terima, pelunasan, dan penghapusan. |
| NFR-02 · Responsif | Layout juga nyaman di PC (pemilik dan PM) |
| NFR-03 · Umpan balik | Setiap request menampilkan status memuat, kondisi kosong, dan pesan error/validasi dari API (wajib brief) |
| NFR-04 · Keamanan | Password di-hash (bcrypt). Rahasia di `.env`. Otorisasi peran di backend, bukan hanya disembunyikan di UI. HTTPS saat deploy. Token publik tidak bisa ditebak. |
| NFR-05 · Integritas | Semua aksi multi-record memakai transaksi Prisma. Uang disimpan sebagai **integer rupiah** (bukan float). |
| NFR-06 · Format error | Seragam: `{ error: { code, message, fields? } }` dengan status 400/401/403/404/409 |
| NFR-07 · Kinerja | Daftar nota dan dashboard < 1 detik untuk ±5.000 nota (pakai index di Phase 4) |
| NFR-08 · Data | Backup DB (fitur Neon) sebelum dipakai nyata |

---

## 8. Scope (MoSCoW Final)

| Prioritas | Item |
|---|---|
| **Must** | FR-01 s.d. FR-16, FR-18, FR-20 s.d. FR-23 · ERD · migrasi · seed · README · bukti uji |
| **Should** | FR-17 pengingat WA · FR-19 simpan PDF · deploy VPS |
| **Could** | FR-24 grafik pendapatan |
| **Won't** | WA otomatis/API · lampiran PDF via WA · booking antar/jemput · pelacakan kurir · pengeluaran · multi-cabang · pembatalan nota setelah diproses · pembayaran sebagian/cicilan · notifikasi push |

**Alasan pemotongan:** Waktu ±3,5 hari dengan 3 orang. Semua item **Won't** butuh integrasi eksternal atau aturan bisnis baru yang belum dikonfirmasi, dan tidak menambah poin rubrik.

---

## 9. Pemetaan ke Skenario Uji Brief

| Skenario brief | Bukti dari aplikasi ini |
|---|---|
| Alur berhasil via UI + data tersimpan | US-01 → US-02 → US-03: nota campuran sampai DIAMBIL, LUNAS. Cek tabel `Order`, `Payment`, `OrderLog`. |
| Positif | US-02 cabang 1 & 2 · US-04 · US-05 |
| Negatif | Serah terima sebelum SELESAI · ketuk ganda "Lanjut" · serah terima/pelunasan ganda · lompat status · staf melunasi bulanan (403) · rollback |
| Dashboard sesuai data | US-08 |

---

## 10. Asumsi yang Perlu Dikoreksi Jika Salah

| # | Asumsi | Dampak jika salah |
|---|---|---|
| A1 | Karpet tidak disetrika (bedcover dan selimut disetrika; boneka dan sepatu hanya dicuci: **FAKTA**) | Hanya seed (`needsIron`) |
| A2 | Estimasi selesai = masuk + 3 hari | Satu konstanta |
| A3 | Hanya pemilik yang boleh mengubah harga, menghapus nota, dan melunasi tagihan bulanan | Aturan otorisasi |
| A4 | Staf melihat dashboard tanpa angka uang | UI dan endpoint |
| A6 | Nota bulanan baru bisa dilunasi setelah diserahkan (DIAMBIL/DIANTAR), karena cucian yang masih diproses belum ditagih | Satu syarat validasi di BR-07 |
| A5 | Periode tagihan = bulan kalender saat nota dibuat, jatuh tempo tgl 10 bulan berikutnya | Query tagihan |
