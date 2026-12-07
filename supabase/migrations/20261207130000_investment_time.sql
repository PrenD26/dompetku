-- Jam pada catatan investasi.
--
-- Sama seperti `transactions.occurred_time`: waktu lokal tanpa zona waktu,
-- dibiarkan NULL untuk catatan lama. Tanggal tetap di `occurred_on` supaya
-- perhitungan modal rata-rata dan pengelompokan per hari tidak berubah.
alter table public.investment_trades
  add column if not exists occurred_time time without time zone;

comment on column public.investment_trades.occurred_time is
  'Jam catatan investasi (waktu lokal, tanpa zona waktu). NULL untuk catatan lama.';
