-- Jam pada pembelian investasi baru (termasuk crypto).
--
-- `add_investment` dulu hanya menerima tanggal, jadi catatan beli pertama dari
-- form Tambah Investasi tidak punya jam padahal beli/jual berikutnya punya.
-- Parameter baru `p_time` diberi nilai bawaan NULL supaya aplikasi versi lama
-- yang masih memanggil 13 parameter tetap jalan. Catatan lama tetap tanpa jam.
--
-- Fungsi lama harus di-drop lebih dulu: `create or replace` dengan jumlah
-- parameter berbeda akan meninggalkan dua versi dan panggilan 13 parameter
-- menjadi ambigu karena `p_time` punya nilai bawaan.
begin;

drop function if exists public.add_investment(text, text, text, text, numeric, bigint, bigint, date, uuid, numeric, integer, text, boolean);

create function public.add_investment(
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
  end if;
  insert into public.investment_trades (investment_id, kind, quantity, amount, fee, occurred_on, occurred_time, account_id)
  values (inv_id, 'beli', p_quantity, p_amount, p_fee, p_date, p_time, p_account);
  return inv_id;
end $function$;

commit;
