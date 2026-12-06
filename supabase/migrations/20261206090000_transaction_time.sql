-- Waktu transaksi (opsional).
--
-- Tanggal tetap disimpan di `occurred_on` supaya filter, pengelompokan per hari,
-- dan urutan lama tidak berubah. `occurred_time` hanya menyimpan jam lokal
-- pengguna tanpa zona waktu.
--
-- Kolom dibiarkan NULL untuk semua transaksi yang sudah ada. Transaksi baru
-- selalu diisi dari pilihan pengguna, atau jam perangkat saat disimpan.
alter table public.transactions
  add column if not exists occurred_time time without time zone;

comment on column public.transactions.occurred_time is
  'Jam transaksi (waktu lokal, tanpa zona waktu). NULL untuk transaksi lama.';
