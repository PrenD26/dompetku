-- Jenis investasi "crypto" (dicatat per koin, harga dari Indodax).
--
-- Sama seperti migrasi reksadana: skema dasar `investments` dibuat langsung di Supabase,
-- jadi constraint jenis dicari lewat kolom `type`, lalu dipasang ulang dengan daftar yang
-- diperluas. `not valid` membuat baris lama tidak dipindai.
do $$
declare
  con record;
begin
  alter table public.investments drop constraint if exists investments_type_check;

  for con in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'investments'
      and c.contype = 'c'
      and c.conkey = array(
        select a.attnum
        from pg_attribute a
        where a.attrelid = t.oid and a.attname = 'type'
      )
  loop
    execute format('alter table public.investments drop constraint %I', con.conname);
  end loop;
end $$;

alter table public.investments
  add constraint investments_type_check
  check (type in ('emas', 'saham', 'deposito', 'reksadana', 'crypto', 'lainnya'))
  not valid;

-- Crypto butuh sampai 8 desimal untuk jumlah koin (0,00000001 BTC) dan harga koin murah
-- (PEPE di bawah Rp 1). Kolom dilebarkan ke `numeric` tanpa batas; melebarkan tidak
-- mengubah nilai yang sudah ada. Bila ada tampilan (view) yang bergantung pada kolomnya,
-- perubahan dilewati dengan catatan, bukan menggagalkan seluruh migrasi.
do $$
begin
  begin
    alter table public.investment_trades alter column quantity type numeric;
  exception when feature_not_supported or dependent_objects_still_exist then
    raise notice 'investment_trades.quantity tidak dilebarkan: ada objek yang bergantung padanya';
  end;
  begin
    alter table public.investments alter column current_price type numeric;
  exception when feature_not_supported or dependent_objects_still_exist then
    raise notice 'investments.current_price tidak dilebarkan: ada objek yang bergantung padanya';
  end;
end $$;
