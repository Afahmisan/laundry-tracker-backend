# **Penugasan Proyek Akhir** **Pemrograman Web**

## ET234305  \|  Semester 3  \|  Departemen Teknologi Informasi ITS

**Kelompok 4 mahasiswa · Tugas diberikan akhir minggu ke-14 · Demo di localhost pada minggu ke-16**

Bangun aplikasi web dengan frontend dan backend yang terintegrasi untuk menyelesaikan satu proses bisnis dari awal hingga akhir. Pilih kasus yang mengharuskan beberapa perubahan data terjadi dalam satu tindakan, misalnya persetujuan peminjaman sekaligus pengurangan stok. Kelas membagi kelompok seadil mungkin dan memastikan semua mahasiswa mendapat kelompok.

# **Ketentuan Minimum**

## **1  Proses bisnis**

Jelaskan siapa pengguna aplikasi, masalahnya, dan hasil yang ingin dicapai. Buat alur dengan minimal empat status dan satu percabangan keputusan. Tentukan tindakan yang diizinkan pada setiap status.

## **2  Database relasional**

Gunakan PostgreSQL (lokal atau Neon) dan Prisma. Buat minimal empat tabel yang digunakan oleh aplikasi. Modelkan relasi induk–detail dan minimal satu relasi many-to-many melalui tabel penghubung. Sertakan ERD, migrasi, dan data awal (seed).

## **3  Aturan bisnis dan transaksi basis data**

Terapkan tiga aturan di backend: batasi perpindahan status, periksa batas berdasarkan data tersimpan, dan cegah tindakan ganda atau bertentangan. Gunakan transaksi basis data pada minimal satu aksi yang mengubah beberapa record, termasuk pencatatan log. Jika aksi gagal, batalkan seluruh perubahan dari aksi tersebut.

## **4  API Express**

Sediakan operasi CRUD untuk proses bisnis. Endpoint daftar utama wajib mendukung pencarian, filter, pengurutan, dan pagination. Jika ada dropdown, ambil pilihannya dari endpoint backend.

## **5  Frontend React**

Gunakan React Router dan Tailwind CSS untuk halaman daftar, detail dengan parameter URL, formulir, dan dashboard. Bangun antarmuka dengan komponen, props, useState, useEffect, dan Fetch API. Tampilkan status memuat, kondisi data kosong, serta pesan error dan validasi dari API. 

## **6  Dashboard Monitoring**

Tampilkan ringkasan data berdasarkan kategori atau status. Dashboard diperbarui otomatis untuk menampilkan kondisi terbaru.

# **Pengujian dan Pengumpulan**

Kumpulkan tautan repositori untuk frontend, backend, dan layanan lain yang dibuat.

Sertakan README berisi analisis singkat, ERD, cara menjalankan aplikasi, kontribusi setiap anggota, dan tangkapan layar aplikasi.

Sertakan bukti untuk tiga skenario uji berikut.

* **Alur berhasil. Jalankan proses utama melalui antarmuka dan pastikan data tersimpan.**  
* **Sertakan positive case dan negative case dari flow aplikasi kalian**  
* **Dashboard sesuai data. Cocokkan rekap dengan seluruh data yang memenuhi filter, termasuk data di halaman lain.**

# **Contoh Peminjaman Alat Laboratorium**

Gunakan tabel Kategori, Alat, Peminjaman, dan DetailPeminjaman. Kelola kategori dan alat melalui CRUD. Satu pengajuan dapat memuat beberapa jenis alat dengan jumlah berbeda.

Pengajuan berubah dari Diajukan menjadi Disetujui, lalu Dikembalikan. Pengajuan berstatus Diajukan juga dapat berubah menjadi Ditolak.

* **Persetujuan berhasil. Ajukan peminjaman dua kabel HDMI dan satu proyektor. Saat pengajuan disetujui, stok kedua alat berkurang dan status berubah.**  
* **Stok tidak mencukupi. Coba setujui pengajuan serupa saat proyektor habis. Status tetap Diajukan dan stok kabel tetap.**  
* **Permintaan berulang. Kirim ulang persetujuan atas pengajuan yang sudah disetujui dan pastikan stok tetap sama. Saat alat dikembalikan, stok bertambah sesuai jumlah yang dipinjam.**

# **Rubrik Penilaian**

Nilai akhir sebesar 100 poin terdiri dari 75 poin kelompok dan 25 poin individu.

| Kriteria | Poin |
| :---- | :---: |
| **Analisis masalah dan kebutuhan pengguna** | **25** |
| **Pemodelan dan rancangan solusi** | **30** |
| **Implementasi dan pengujian** | **20** |
| **Pemahaman kode** | **25** |
| **Total** | **100** |

