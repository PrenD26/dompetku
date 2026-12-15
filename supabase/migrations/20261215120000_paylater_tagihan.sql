/* Tagihan dan limit wallet paylater (docs/peningkatan-kualitas.md, fase 2).

   Semuanya opsional dan hanya dipakai untuk wallet berjenis 'paylater'; pembukuan saldo tidak berubah.

   - `tagihan_cetak`: tanggal (1-31) tagihan dicetak/ditutup. Belanja setelah tanggal ini masuk tagihan berikutnya.
   - `tagihan_tempo`: tanggal (1-31) tagihan harus dibayar. Tanpa ini, tagihan tidak masuk prakiraan arus kas.
   - `limit_kredit`: batas pemakaian dalam rupiah, untuk menampilkan sisa limit. Tidak membatasi pencatatan.

   Aman dijalankan ulang. Klien tetap jalan bila migrasi ini belum dijalankan (fetchOpenings mundur ke
   pembacaan tanpa kolom ini); hanya menyimpan tagihan/limit yang ditolak dengan pesan "Jalankan migrasi terbaru dulu". */

alter table public.accounts add column if not exists tagihan_cetak smallint;
alter table public.accounts add column if not exists tagihan_tempo smallint;
alter table public.accounts add column if not exists limit_kredit numeric;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'accounts_tagihan_cetak_hari') then
    alter table public.accounts
      add constraint accounts_tagihan_cetak_hari check (tagihan_cetak is null or tagihan_cetak between 1 and 31);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'accounts_tagihan_tempo_hari') then
    alter table public.accounts
      add constraint accounts_tagihan_tempo_hari check (tagihan_tempo is null or tagihan_tempo between 1 and 31);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'accounts_limit_kredit_positif') then
    alter table public.accounts
      add constraint accounts_limit_kredit_positif check (limit_kredit is null or limit_kredit >= 0);
  end if;
end
$$;
