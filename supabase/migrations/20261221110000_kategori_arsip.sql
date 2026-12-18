/* Arsip kategori buatan pengguna: `archived_at` terisi = kategori disembunyikan dari semua pilihan, riwayatnya
   tetap ada. Sama seperti `accounts.archived_at`. Kolom ini sudah dipakai klien sejak 4.7.x tanpa migrasi, jadi
   berkas ini hanya memastikan kolomnya ada di database mana pun. Aman dijalankan berulang. */
alter table public.categories add column if not exists archived_at timestamptz;
