/* Biaya admin transfer dan anggaran bergulir (docs/peningkatan-kualitas.md, fase 5).

   - `transactions.fee_of`: biaya admin transfer dicatat sebagai pengeluaran biasa (kategori "Biaya admin") yang menunjuk
     transfernya. Saldo wallet tetap dihitung dari transaksi, jadi tampilan saldo tidak perlu diubah. Menghapus transfer
     ikut menghapus biayanya.
   - `budgets.rollover_since`: tanggal awal siklus saat "Bawa sisa" dinyalakan; NULL = mati (perilaku lama). Sisa atau
     kelebihan siklus sebelumnya hanya dibawa bila siklus itu dimulai pada atau sesudah tanggal ini.

   Aman dijalankan ulang. Klien tetap jalan bila migrasi ini belum dijalankan: transfer tanpa biaya dan anggaran tanpa
   "Bawa sisa" tidak berubah; biaya admin dan "Bawa sisa" ditolak dengan pesan "Jalankan migrasi terbaru dulu". */

alter table public.transactions
  add column if not exists fee_of uuid references public.transactions(id) on delete cascade;

create index if not exists transactions_fee_of_idx on public.transactions (fee_of) where fee_of is not null;

alter table public.budgets add column if not exists rollover_since date;
