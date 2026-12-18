/* Penyesuaian saldo: kategori sistem untuk transaksi selisih saldo wallet.

   "Sesuaikan saldo" tidak lagi mengubah `accounts.opening_balance` (itu hanya untuk wallet baru dan impor),
   melainkan mencatat transaksi "Penyesuaian saldo" pada tanggal hari itu. Kategorinya baris bersama
   (`user_id` kosong) dengan penanda `sistem`, satu untuk pengeluaran dan satu untuk pemasukan, dan tidak
   ditampilkan di pemilih kategori maupun dihitung ke anggaran. Riwayatnya tetap terlihat dan bisa dibatalkan.

   Aman dijalankan berulang: kolom ditambah bila belum ada, baris hanya dibuat bila belum ada. */
alter table public.categories add column if not exists sistem text;

insert into public.categories (user_id, kind, name, icon, sistem)
select null, 'pengeluaran', 'Penyesuaian saldo', 'scale-balanced', 'penyesuaian_saldo'
where not exists (
  select 1 from public.categories where sistem = 'penyesuaian_saldo' and kind = 'pengeluaran'
);

insert into public.categories (user_id, kind, name, icon, sistem)
select null, 'pemasukan', 'Penyesuaian saldo', 'scale-balanced', 'penyesuaian_saldo'
where not exists (
  select 1 from public.categories where sistem = 'penyesuaian_saldo' and kind = 'pemasukan'
);
