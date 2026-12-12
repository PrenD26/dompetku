/* Kartu wallet fase 1 (docs/kartu-wallet.md): data untuk kartu bergaya kartu debit.

   - `kartu_akhir`: 4 digit terakhir yang diisi pengguna sendiri (angka rekening, angka kartu, atau 4 digit nomor
     HP untuk e-wallet). HANYA 4 digit, tidak pernah nomor penuh. Kosong (null) = tidak ditampilkan.
   - `warna`: kunci palet pilihan pengguna (lihat PALET di src/lib/finance/walletKartu.js). null = otomatis.

   Aman dijalankan ulang. Klien tetap jalan bila migrasi ini belum dijalankan (fetchOpenings jatuh ke
   pembacaan tanpa kolom ini). */

alter table public.accounts add column if not exists kartu_akhir text;
alter table public.accounts add column if not exists warna text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'accounts_kartu_akhir_4digit') then
    alter table public.accounts
      add constraint accounts_kartu_akhir_4digit check (kartu_akhir is null or kartu_akhir ~ '^[0-9]{4}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'accounts_warna_kunci') then
    alter table public.accounts
      add constraint accounts_warna_kunci check (warna is null or warna ~ '^[a-z0-9-]{1,20}$');
  end if;
end
$$;
