/* Desain kartu wallet: pilihan bentuk/tata letak kartu, terpisah dari warna.

   - `desain`: kunci desain dari KARTU_DESAIN di src/lib/finance/walletKartu.js
     (klasik, minimalis, geometris, mewah, dompet, blu, pita, kaca). null = otomatis menurut
     jenis wallet (bank klasik, e-wallet minimalis, tunai dompet).

   Aman dijalankan ulang. Klien tetap jalan bila migrasi ini belum dijalankan (fetchOpenings
   mundur ke pembacaan tanpa kolom ini). */

alter table public.accounts add column if not exists desain text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'accounts_desain_kunci') then
    alter table public.accounts
      add constraint accounts_desain_kunci check (desain is null or desain ~ '^[a-z]{1,12}$');
  end if;
end
$$;
