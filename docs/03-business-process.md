# Phase 3 — Business Process Modeling: Laundry Tracker

**Status:** v0.1 · **Tanggal:** 2026-12-10
**Rujukan:** aturan bisnis (BR-xx), FR, dan US ada di [02-product-requirements.md](02-product-requirements.md). Dokumen ini hanya memodelkan alurnya.
Semua diagram ditulis dalam **Mermaid**, jadi bisa langsung ditempel ke README GitHub dan akan dirender otomatis.

---

## 1. State Transition Diagram (Status Nota)

```mermaid
stateDiagram-v2
    direction LR
    [*] --> DITERIMA : Buat nota (≥1 item)

    state cekCuci <<choice>>
    DITERIMA --> cekCuci : Lanjut
    cekCuci --> DICUCI : ada item perlu cuci
    cekCuci --> DISETRIKA : semua item "setrika saja"

    state cekSetrika <<choice>>
    DICUCI --> cekSetrika : Lanjut
    cekSetrika --> DISETRIKA : ada item perlu setrika
    cekSetrika --> SELESAI : tidak ada item perlu setrika

    DISETRIKA --> SELESAI : Lanjut

    state cekSerah <<choice>>
    SELESAI --> cekSerah : Serah terima
    cekSerah --> DIAMBIL : metode = AMBIL
    cekSerah --> DIANTAR : metode = ANTAR

    DIAMBIL --> [*]
    DIANTAR --> [*]
```

**Status pembayaran** berjalan terpisah: `BELUM_LUNAS → LUNAS`. Tidak ada transisi balik.
- Pelanggan **LANGSUNG**: berubah tepat saat serah terima (BR-05).
- Pelanggan **BULANAN**: berubah saat pemilik melunasi tagihan (BR-07).

### Tindakan yang diizinkan per status (wajib brief: "tindakan yang diizinkan pada setiap status")

| Status | Lanjut tahap | Serah terima | Ubah isi nota | Ubah metode serah | Hapus nota | Lunasi (bulanan) |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| DITERIMA | ✅ | ❌ | ✅ | ✅ | ✅ pemilik | ❌ |
| DICUCI | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ |
| DISETRIKA | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ |
| SELESAI | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ |
| DIAMBIL / DIANTAR | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ pemilik, jika BULANAN & BELUM_LUNAS |

Semua sel ❌ ditegakkan di backend (`409`), bukan hanya disembunyikan di UI.

---

## 2. Use Case Diagram

Mermaid tidak punya diagram use case bawaan, jadi dimodelkan dengan flowchart. Untuk laporan formal, diagram ini bisa digambar ulang di draw.io dengan isi yang sama.

```mermaid
flowchart LR
    Staf([👤 Staf])
    Pemilik([👤 Pemilik])
    Pelanggan([👤 Pelanggan])

    subgraph Sistem["Laundry Tracker"]
        UC1(Login)
        UC2(Cari / daftar pelanggan)
        UC3(Buat nota)
        UC4(Kirim WA nota & tautan)
        UC5(Lihat kerja hari ini)
        UC6(Lanjut tahap)
        UC7(Kirim WA cucian selesai)
        UC8(Serah terima + lunasi)
        UC9(Ubah / hapus nota)
        UC10(Kelola layanan & harga)
        UC11(Lihat tagihan bulanan)
        UC12(Lunasi tagihan bulanan)
        UC13(Ingatkan tunggakan via WA)
        UC14(Lihat dashboard)
        UC15(Cek status & nota via token)
    end

    Staf --- UC1 & UC2 & UC3 & UC4 & UC5 & UC6 & UC7 & UC8 & UC14
    Pemilik --- UC1 & UC9 & UC10 & UC11 & UC12 & UC13 & UC14
    Pelanggan --- UC15

    UC3 -. include .-> UC2
    UC6 -. extend saat jadi SELESAI .-> UC7
    UC11 -. extend .-> UC12
    UC11 -. extend lewat tempo .-> UC13
```

Pemilik **mewarisi semua use case staf** (generalisasi). Garis ke use case staf tidak digambar agar diagram tetap terbaca.

---

## 3. User Journey

### 3.1 Pelanggan (masalah utama: sungkan bertanya)

| Tahap | Aksi pelanggan | Sentuhan sistem | Sebelum sistem | Sesudah sistem |
|---|---|---|---|---|
| Menitipkan | Datang, menyerahkan cucian | Staf mencatat nota | Mendapat nota kertas tulisan tangan | Menerima WA berisi rincian, total, estimasi, dan tautan |
| Menunggu (2–3 hari) | Penasaran apakah cucian sudah selesai | Halaman `/t/:token` | Sungkan bertanya, takut dianggap tidak sabar | Membuka tautan dan melihat langkah status |
| Selesai | — | Staf menekan "Kirim WA: cucian selesai" | Tidak tahu, atau harus bertanya | Mendapat WA |
| Mengambil / diantar | Membayar (LANGSUNG) | Serah terima + lunas | Bisa ada salah paham soal berat/harga | Total sama dengan yang tertera di nota digital |

### 3.2 Hari kerja staf (mengikuti jadwal nyata laundry)

| Jam | Kegiatan [FAKTA] | Layar yang dipakai |
|---|---|---|
| Pagi | Bersih-bersih, mulai mencuci | Tab **Cuci** → "Lanjut: Dicuci" per nota yang masuk mesin |
| Setelah bersih-bersih | Menyetrika | Tab **Setrika** → "Lanjut: Disetrika", lalu "Lanjut: Selesai" + Kirim WA |
| Sepanjang hari | Menerima cucian baru | **Buat nota** |
| 15.00 | Cuci berhenti, mulai mengantar | Tab **Antar** → serah terima per nota di lokasi pelanggan |
| Kapan saja | Pelanggan datang mengambil | Tab **Siap Diambil** → serah terima |

### 3.3 Pemilik

Membuka **Dashboard** (ringkasan per status, uang diterima, tunggakan) → **Tagihan** → melunasi saat pelanggan bulanan membayar → mengingatkan pelanggan yang lewat tempo lewat WA.

---

## 4. Activity Diagrams

### 4.1 Buat nota (US-01)

```mermaid
flowchart TD
    A([Mulai]) --> B[Staf ketik nama / no. WA]
    B --> C{Pelanggan ditemukan?}
    C -- Ya --> E[Pilih pelanggan]
    C -- Tidak --> D[Isi nama, no. WA, alamat, tipe bayar]
    D --> D1{Valid & no. WA belum terdaftar?}
    D1 -- Tidak --> D2[Tampilkan pesan error dari API] --> D
    D1 -- Ya --> E
    E --> F[Tambah item: pilih layanan + berat/jumlah]
    F --> G{Tambah item lagi?}
    G -- Ya --> F
    G -- Tidak --> H[Pilih metode serah: Ambil / Antar]
    H --> I[Simpan]
    I --> J{Server: ≥1 item, jumlah > 0,<br/>layanan aktif, ANTAR → alamat ada?}
    J -- Tidak --> K[400 + pesan per field] --> F
    J -- Ya --> L[Server hitung harga dari DB, total,<br/>token, estimasi; simpan nota + item + log]
    L --> M[Tampilkan nota + tombol Kirim WA]
    M --> N([Selesai])
```

### 4.2 Lanjut tahap (US-02): logika backend

```mermaid
flowchart TD
    A([POST lanjut tahap<br/>orderId, fromStatus]) --> B{Login & nota ada?}
    B -- Tidak --> X1[401 / 404]
    B -- Ya --> C{status DB == fromStatus?}
    C -- Tidak --> X2[409 Status sudah berubah<br/>— ketuk ganda / HP lain]
    C -- Ya --> D{Status sekarang}
    D -- DITERIMA --> E{Ada item needsWash?}
    E -- Ya --> S1[next = DICUCI]
    E -- Tidak --> S2[next = DISETRIKA]
    D -- DICUCI --> F{Ada item needsIron?}
    F -- Ya --> S2
    F -- Tidak --> S3[next = SELESAI]
    D -- DISETRIKA --> S3
    D -- SELESAI / final --> X3[409 Gunakan serah terima /<br/>nota sudah selesai]
    S1 & S2 & S3 --> T["Transaksi: UPDATE … WHERE status = fromStatus<br/>+ INSERT log"]
    T --> U{Baris ter-update = 1?}
    U -- Tidak --> X2
    U -- Ya --> V[200 + nota terbaru]
```

### 4.3 Serah terima (US-03, US-04): transaksi utama

```mermaid
flowchart TD
    A([Staf tekan Serahkan]) --> B[Dialog konfirmasi:<br/>LANGSUNG → 'Terima Rp total'<br/>BULANAN → 'Masuk tagihan bulan ini']
    B --> C{Konfirmasi?}
    C -- Batal --> Z([Tidak ada perubahan])
    C -- Ya --> D[POST serah terima, fromStatus = SELESAI]
    D --> E{status DB == SELESAI?}
    E -- Tidak --> X1[409 — belum selesai / sudah diserahkan]
    E -- Ya --> F[BEGIN TRANSACTION]
    F --> G[status → DIAMBIL atau DIANTAR<br/>sesuai metode serah]
    G --> H{Tipe bayar pelanggan}
    H -- LANGSUNG --> I[paymentStatus → LUNAS<br/>INSERT Payment jumlah = total DB]
    H -- BULANAN --> J[tetap BELUM_LUNAS]
    I & J --> K[INSERT log]
    K --> L{Semua berhasil?}
    L -- Ya --> M[COMMIT → 200]
    L -- Tidak --> N[ROLLBACK → 500<br/>nota tetap SELESAI & BELUM_LUNAS]
```

### 4.4 Lunasi tagihan bulanan (US-05)

```mermaid
flowchart TD
    A([Pemilik buka Tagihan]) --> B[Pilih pelanggan + periode]
    B --> C[Daftar nota BELUM_LUNAS<br/>semua tercentang]
    C --> D{Hapus centang sebagian?}
    D -- Ya --> E[Pemilik hapus centang] --> F
    D -- Tidak --> F[Tekan Lunasi → konfirmasi total]
    F --> G[POST orderIds]
    G --> H{Peran = PEMILIK?}
    H -- Tidak --> X0[403]
    H -- Ya --> I{orderIds tidak kosong?}
    I -- Tidak --> X1[400 Pilih minimal 1 nota]
    I -- Ya --> J[BEGIN TRANSACTION]
    J --> K{Setiap nota: milik pelanggan ini,<br/>BULANAN, sudah diserahkan, BELUM_LUNAS?}
    K -- Ada yang tidak --> R[ROLLBACK → 409<br/>sebutkan nota yang bermasalah]
    K -- Semua ya --> L[Hitung jumlah total dari DB]
    L --> M[INSERT Payment<br/>UPDATE semua nota → LUNAS, paymentId<br/>INSERT log per nota]
    M --> N[COMMIT → 200]
```

---

## 5. Happy Path & Alternative Flows

| ID | Alur | Jalur |
|---|---|---|
| **HP-1** | **Happy path utama** (skenario demo "alur berhasil") | Bu Ani (LANGSUNG) menitipkan 3 kg Cuci+Setrika + 1 Bedcover, metode AMBIL → DITERIMA → DICUCI → DISETRIKA → SELESAI (Kirim WA) → serah terima Rp X → DIAMBIL, LUNAS |
| AF-1 | Cabang 1: hanya setrika | 2 kg Setrika Saja → DITERIMA → **DISETRIKA** → SELESAI |
| AF-2 | Cabang 2: tanpa setrika | Sepatu + Boneka → DITERIMA → DICUCI → **SELESAI** |
| AF-3 | Cabang 3: diantar | Metode ANTAR → muncul di tab Antar pukul 15.00 → **DIANTAR** |
| AF-4 | Pelanggan bulanan | Kos Melati → serah terima → DIANTAR, **tetap BELUM_LUNAS** → pemilik melunasi di akhir bulan |
| AF-5 | Pelunasan sebagian nota | Pemilik menghapus centang 1 dari 4 nota → 3 lunas, 1 tetap ditagih |
| AF-6 | Pelanggan baru | Tidak ditemukan saat dicari → daftar → lanjut membuat nota |
| AF-7 | Salah input | Nota masih DITERIMA → ubah item, atau pemilik menghapus nota |
| AF-8 | Ganti metode serah | Pelanggan minta diantar saat nota DISETRIKA → ubah metode ke ANTAR (alamat wajib ada) |
| AF-9 | Pelanggan tidak di rumah saat diantar [ASUMSI] | Staf **tidak** menekan serah terima → nota tetap SELESAI, diantar lagi besok. Tidak butuh status baru. |
| AF-10 | Pelanggan cek status | Buka `/t/:token` → melihat langkah status sesuai rute notanya |

---

## 6. Exception Handling

| # | Kejadian | Deteksi | Respons API | Yang dilihat pengguna (bahasa sederhana) | Data |
|---|---|---|---|---|---|
| E1 | Input tidak valid (berat ≤ 0, item kosong, no. WA kosong) | Validasi server | `400` + `fields` | Pesan merah di bawah kolom: "Berat harus lebih dari 0" | Tidak berubah |
| E2 | No. WA sudah terdaftar | Unique constraint | `409` | "Nomor ini sudah terdaftar atas nama Bu Ani. Pakai pelanggan ini?" | Tidak berubah |
| E3 | Ketuk ganda / HP lain sudah memajukan status | `fromStatus` ≠ DB | `409` | "Status sudah berubah, data dimuat ulang" + refresh otomatis | Hanya maju 1 tahap |
| E4 | Lompat / mundur status | Tabel transisi | `409` | (Tombol tidak tampil. Pesan hanya muncul jika API dipanggil langsung) | Tidak berubah |
| E5 | Serah terima sebelum SELESAI / serah terima ganda | Status DB | `409` | "Cucian belum selesai" / "Cucian sudah diserahkan" | Tidak berubah |
| E6 | Ubah item setelah DICUCI / hapus nota yang sudah diproses | Status DB | `409` | "Nota sudah diproses, tidak bisa diubah" | Tidak berubah |
| E7 | Pelunasan berisi nota yang tidak valid | Validasi dalam transaksi | `409` + daftar nota | "Nota #123 sudah lunas" | **Rollback semua** |
| E8 | Gagal di tengah transaksi (DB error) | Exception Prisma | `500` | "Gagal menyimpan, coba lagi. Data aman, tidak ada yang berubah." | **Rollback semua** |
| E9 | ANTAR tanpa alamat | Data pelanggan | `400` | "Isi alamat pelanggan dulu untuk diantar" | Tidak berubah |
| E10 | Belum login / sesi habis | Middleware auth | `401` | Diarahkan ke halaman login | — |
| E11 | Staf membuka fitur pemilik | Middleware peran | `403` | "Hanya pemilik yang bisa melakukan ini" | — |
| E12 | Token salah | Tidak ditemukan | `404` | "Nota tidak ditemukan. Periksa kembali tautan dari WA." | — |
| E13 | Koneksi terputus | `fetch` gagal | — | "Tidak ada koneksi. Coba lagi." + tombol Coba lagi | — |
| E14 | Layanan dinonaktifkan saat formulir terbuka | Validasi server | `400` | "Layanan sudah tidak tersedia, pilih yang lain" | Tidak berubah |

**Prinsip:** Setiap penolakan `409`/`400` **tidak mengubah data apa pun**. Setiap aksi multi-record berjalan di dalam satu transaksi sehingga tidak pernah tersimpan setengah jadi. Inilah yang dibuktikan pada skenario uji negatif.
