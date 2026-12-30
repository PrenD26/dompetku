-- Aset fisik (properti, kendaraan, barang berharga) dan nilai awal aset manual.
--
-- Aset fisik disimpan di `investments` dengan jenis baru. Sama seperti migrasi
-- reksadana dan crypto: constraint jenis dicari lewat kolom `type`, lalu dipasang
-- ulang dengan daftar yang diperluas. `not valid` membuat baris lama tidak dipindai.
--
-- `add_investment` kini mengisi `current_price` untuk aset manual (aset fisik dan
-- "Lainnya") supaya nilainya tidak tampil Rp 0 setelah dicatat. Hak EXECUTE
-- dikunci ulang ke `authenticated` (pola `20261226110000_kunci_rpc_susulan.sql`).
begin;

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
  check (type in ('emas', 'saham', 'deposito', 'reksadana', 'crypto', 'lainnya', 'properti', 'kendaraan', 'barang'))
  not valid;

create or replace function public.add_investment(
  p_type text,
  p_subtype text,
  p_provider text,
  p_name text,
  p_quantity numeric,
  p_amount bigint,
  p_fee bigint,
  p_date date,
  p_account uuid default null,
  p_rate numeric default null,
  p_tenor integer default null,
  p_venue text default null,
  p_separate boolean default false,
  p_time time default null
)
returns uuid
language plpgsql
set search_path to ''
as $function$
declare inv_id uuid; k text; nm text; v text;
begin
  nm := case when p_type = 'saham' then upper(trim(p_name)) else trim(p_name) end;
  v := nullif(trim(coalesce(p_venue, '')), '');
  k := public.invest_key(p_type, p_subtype, p_provider, nm, v, p_separate);
  if k is not null then
    select id into inv_id from public.investments
     where user_id = auth.uid()
       and public.invest_key(type, subtype, provider, name, venue, separate) = k
     order by created_at limit 1;
  end if;
  if inv_id is null then
    insert into public.investments (type, subtype, provider, name, rate_pa, tenor_months, venue, separate)
    values (p_type, p_subtype, p_provider, nm, p_rate, p_tenor, v, p_separate)
    returning id into inv_id;
    if p_type in ('properti', 'kendaraan', 'barang', 'lainnya') then
      update public.investments
         set current_price = p_amount,
             price_source = 'manual',
             price_updated_at = current_date,
             price_set_at = now()
       where id = inv_id;
    end if;
  end if;
  insert into public.investment_trades (investment_id, kind, quantity, amount, fee, occurred_on, occurred_time, account_id)
  values (inv_id, 'beli', p_quantity, p_amount, p_fee, p_date, p_time, p_account);
  return inv_id;
end $function$;

revoke all on function public.add_investment(text, text, text, text, numeric, bigint, bigint, date, uuid, numeric, integer, text, boolean, time) from public, anon;
grant execute on function public.add_investment(text, text, text, text, numeric, bigint, bigint, date, uuid, numeric, integer, text, boolean, time) to authenticated;

commit;
