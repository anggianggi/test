# Panduan menambah modul

Struktur kode dibuat agar tiap fitur punya tempat sendiri. Ikuti langkah di bawah saat menambah halaman data baru.

## Struktur folder

```text
frontend/src/
  app/                 Pengatur sesi, navigasi, dan pemilihan halaman
  components/           Komponen kecil yang dipakai ulang
  config/               Daftar menu, endpoint, field formulir, dan template
  pages/                Satu file untuk setiap halaman aplikasi
  services/             Komunikasi HTTP dengan API
backend/src/
  app.js                Merakit Express dan mendaftarkan route
  middleware/           Pemeriksaan login dan peran pengguna
  routes/               Endpoint API yang dikelompokkan berdasarkan fitur
  services/             Proses bersama, seperti membuat admin awal
  db.js                 Koneksi PostgreSQL
  validator.js          Validasi aturan jadwal
```

## Menambah halaman data utama

1. Tambahkan endpoint daftar pada `frontend/src/config/navigation.js` di `dataEndpoints`.
2. Tambahkan field formulir dan kolom tabel pada `frontend/src/config/masterData.js`.
3. Tambahkan route `GET` dan `POST` untuk data tersebut pada `backend/src/routes/masterData.js`.
4. Tambahkan nama tabel dan kolom yang boleh diedit ke `editableEntities` di file yang sama. Daftar ini membatasi kolom yang bisa diubah melalui route umum `PUT` dan `DELETE`.
5. Jalankan ulang aplikasi dengan `podman compose up -d --build`.

Halaman master data akan otomatis memakai formulir, tabel, edit, dan hapus dari `MasterDataPage.jsx`.

## Menambah halaman dengan alur khusus

1. Buat file halaman baru di `frontend/src/pages/`, misalnya `ReportsPage.jsx`.
2. Buat komponen React yang menerima data dan fungsi aksi melalui props.
3. Tambahkan menu pada `frontend/src/config/navigation.js`.
4. Impor halaman dan hubungkan menu tersebut di `frontend/src/app/App.jsx`.
5. Buat file route tersendiri di `backend/src/routes/` bila endpoint-nya punya alur khusus.
6. Daftarkan router baru di `backend/src/app.js`. Pilih `globalAdminApi` untuk perubahan master/akun; gunakan `protectedApi` untuk fitur jadwal yang juga dipakai admin prodi, lalu periksa scope program pada setiap operasi data jadwal.

## Pola API

Gunakan helper `api` dari `frontend/src/services/api.js`; helper ini menambahkan token sesi dan mengubah respons gagal menjadi pesan yang bisa ditampilkan.
Di backend, gunakan query PostgreSQL berparameter seperti `pool.query('SELECT ... WHERE id = $1', [id])`. Jangan gabungkan nilai dari form langsung ke teks SQL. Jika nama tabel atau kolom perlu dipilih secara dinamis, batasi nilainya ke daftar konfigurasi tetap seperti `editableEntities`. `protectedApi` menerima peran admin yang dapat mengelola jadwal; `globalAdminApi` mengecualikan admin program studi dari perubahan master dan akun.

Untuk fitur baru yang punya banyak aturan, pisahkan validasi atau proses bersama ke fungsi/service kecil. Biarkan file halaman mengatur tampilan dan input pengguna, sedangkan route menangani HTTP dan service menangani aturan proses.

## Menambah jenis impor Excel

1. Tambahkan label, nama header, kolom wajib, dan satu baris contoh di `frontend/src/config/importTemplates.js`.
2. Tambahkan penyimpanan baris entity pada `importOneRow` di `backend/src/routes/imports.js`. Gunakan query berparameter dan cari ID relasi dari kode yang dibawa template.
3. Tambahkan validasi semua kolom wajib sebelum query berjalan. Satu baris yang gagal akan membatalkan transaksi seluruh file.
4. Pastikan route impor memakai `globalAdminApi`, lalu jalankan ulang stack.

Saat ini template siap pakai tersedia untuk gedung, ruang kuliah, jurusan, program studi, dosen, mata kuliah, kelas, dan kurikulum. Nama header harus sama dengan template. Impor ruang memakai `building_code`, `building_name`, `code`, `capacity`, serta `room_type` opsional; gedung dan ruang disimpan dalam transaksi yang sama.

## Mengatur scope admin program studi

Akun `PROGRAM_ADMIN` dibuat dari halaman **Admin Program Studi**. Route pembuatan akun menyimpan `study_program_id` di `user_roles`; login memasukkan scope tersebut ke token. Middleware memuat ulang role dan scope dari database pada setiap request. Route jadwal harus memeriksa scope saat membuat jadwal, membaca entri, menyimpan penempatan, menghapus penempatan, dan memvalidasi jadwal.

Perubahan skema untuk gedung aktif dan scope program jadwal ada di `database/migrations/003_program_scopes_timeslots_buildings.sql`. Migrations otomatis hanya berjalan untuk volume PostgreSQL baru; apply migration yang belum berjalan pada volume lama.

## Menambah halaman CRUD khusus

Timeslot menggunakan pola halaman khusus karena memerlukan aturan tambahan: jam akhir harus melewati jam mulai, rentang tidak boleh tumpang tindih pada hari yang sama, dan slot yang dipakai jadwal tidak dapat dihapus atau dinonaktifkan. Ikuti pemisahan yang sama: route di `backend/src/routes/timeSlots.js`, layar di `frontend/src/pages/TimeSlotsPage.jsx`, serta endpoint dan menu di `frontend/src/config/navigation.js`.

## Rekap dan visualisasi jadwal

Endpoint laporan berada pada `backend/src/routes/reports.js`. Rekap SKS membaca penempatan pada satu `schedule_run_id`, lalu menghubungkannya ke mata kuliah dan dosen pengampu. Gunakan `required_sks` jika terisi; jika kosong, gunakan jumlah SKS teori dan praktik. Visualisasi okupansi memakai data timeslot, durasi penempatan, kelas, ruang, dan dosen pada versi jadwal yang dipilih. Pertahankan pemeriksaan scope melalui `canAccessStudyProgram` untuk admin prodi.
