/* Investasi: dividen, bunga deposito berjalan, kurs asing (docs/peningkatan-kualitas.md, fase 7).

   - `investment_trades.kind` menerima 'dividen' (dividen, kupon, bunga cair, bagi hasil). Catatan dividen berjumlah 0:
     menambah saldo wallet seperti penjualan, tanpa mengubah jumlah unit. Batas cek lama untuk kind dan quantity diganti.
   - `investments.accrue_interest` (bawaan false) dan `investments.interest_tax` (% pajak bunga, bawaan 0): pilihan,
     bukan perubahan bawaan; nilai deposito yang baru naik saat jatuh tempo tetap jadi perilaku bawaan.
   - `transactions.fx_currency`, `fx_amount`, `fx_rate`: nominal asli dan kurs yang dipakai saat mencatat. `amount` tetap
     rupiah, jadi saldo dan semua laporan tidak berubah.

   Aman dijalankan ulang. Klien tetap jalan bila migrasi belum dijalankan: dividen, bunga berjalan, pajak bunga, dan kurs
   ditolak dengan pesan "Jalankan migrasi terbaru dulu". */

alter table public.investments add column if not exists accrue_interest boolean not null default false;
alter table public.investments add column if not exists interest_tax numeric(5,2) not null default 0;
alter table public.transactions add column if not exists fx_currency text;
alter table public.transactions add column if not exists fx_amount numeric(18,4);
alter table public.transactions add column if not exists fx_rate numeric(18,4);

do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.investment_trades'::regclass and contype = 'c'
      and (pg_get_constraintdef(oid) ilike '%kind%' or pg_get_constraintdef(oid) ilike '%quantity%')
      and conname not in ('investment_trades_kind_valid', 'investment_trades_qty_valid')
  loop
    execute format('alter table public.investment_trades drop constraint %I', c.conname);
  end loop;
  if not exists (select 1 from pg_constraint where conname = 'investment_trades_kind_valid') then
    alter table public.investment_trades
      add constraint investment_trades_kind_valid check (kind in ('beli', 'jual', 'dividen'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'investment_trades_qty_valid') then
    alter table public.investment_trades
      add constraint investment_trades_qty_valid check (quantity >= 0 and (kind = 'dividen' or quantity > 0));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'investments_pajak_bunga_valid') then
    alter table public.investments
      add constraint investments_pajak_bunga_valid check (interest_tax between 0 and 100);
  end if;
end
$$;
