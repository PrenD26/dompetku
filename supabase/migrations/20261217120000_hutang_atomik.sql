/* Hutang atomik (docs/peningkatan-kualitas.md, fase 6).

   Dulu klien menjalankan beberapa langkah berurutan (hutang, pelunasan, transaksi arus kas) dan membatalkan manual bila
   gagal di tengah; bila pembatalan ikut gagal, data setengah jadi. Keempat fungsi di bawah menjalankan semua langkah itu
   dalam SATU transaksi database, mengikuti pola `impor_transaksi` dan `skip_recurring`:

   - `debt_create(p_debt, p_cashflow)`
   - `debt_pay(p_debt_id, p_payment, p_cashflow, p_debt_update)`
   - `debt_edit(p_debt_id, p_correction, p_update)`
   - `debt_delete(p_debt_id, p_reversals)`

   Fungsi berjalan sebagai pemanggil (security invoker), jadi RLS tetap berlaku; `user_id` baris yang disisipkan dipaksa
   sama dengan `auth.uid()`. Hanya kunci yang cocok dengan kolom tabel dipakai; kolom bawaan (created_at dst.) tidak tertimpa NULL. Id baris dibuat klien,
   jadi mengirim ulang operasi yang sebenarnya sudah berhasil berakhir 23505 (klien menganggapnya terkirim).

   Aman dijalankan ulang. Klien mundur ke cara berurutan lama bila fungsi ini belum ada. */

/* Sisipkan satu baris dari JSON. Hanya kunci yang cocok dengan kolom tabel yang dipakai, jadi kolom yang tidak dikirim
   tetap memakai nilai bawaannya (created_at, updated_at, dst.) dan kunci tak dikenal diabaikan. */
create or replace function public._insert_json(p_table regclass, p_row jsonb)
returns void
language plpgsql
set search_path = public
as $$
declare
  cols text;
begin
  select string_agg(format('%I', k), ', ') into cols
  from jsonb_object_keys(p_row) k
  where exists (select 1 from pg_attribute a
                where a.attrelid = p_table and a.attname = k and a.attnum > 0 and not a.attisdropped);
  if cols is null then raise exception 'Baris kosong' using errcode = '22023'; end if;
  execute format('insert into %s (%s) select %s from jsonb_populate_record(null::%s, $1)', p_table, cols, cols, p_table)
    using p_row;
end;
$$;

create or replace function public._debt_patch(p_id uuid, p_patch jsonb)
returns void
language plpgsql
set search_path = public
as $$
declare
  k text;
  sets text := '';
  n bigint;
begin
  if p_patch is null or p_patch = '{}'::jsonb then return; end if;
  for k in select jsonb_object_keys(p_patch) loop
    if k in ('id', 'user_id', 'created_at') then
      raise exception 'Kolom hutang tidak boleh diubah: %', k using errcode = '22023';
    end if;
    if exists (select 1 from pg_attribute a
               where a.attrelid = 'public.debts'::regclass and a.attname = k and a.attnum > 0 and not a.attisdropped) then
      sets := sets || format('%I = r.%I, ', k, k);
    end if;
  end loop;
  if sets = '' then return; end if;
  execute format(
    'update public.debts d set %s from (select * from jsonb_populate_record(null::public.debts, $1)) r where d.id = $2',
    rtrim(sets, ', ')
  ) using p_patch, p_id;
  get diagnostics n = row_count;
  if n = 0 then
    raise exception 'Hutang tidak ditemukan' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public._debt_tx(p_tx jsonb)
returns void
language plpgsql
set search_path = public
as $$
begin
  if p_tx is null or p_tx = 'null'::jsonb then return; end if;
  perform public._insert_json('public.transactions'::regclass, p_tx || jsonb_build_object('user_id', auth.uid()));
end;
$$;

create or replace function public.debt_create(p_debt jsonb, p_cashflow jsonb default null)
returns void
language plpgsql
set search_path = public
as $$
begin
  perform public._insert_json('public.debts'::regclass, p_debt || jsonb_build_object('user_id', auth.uid()));
  perform public._debt_tx(p_cashflow);
end;
$$;

create or replace function public.debt_pay(
  p_debt_id uuid, p_payment jsonb, p_cashflow jsonb default null, p_debt_update jsonb default '{}'::jsonb
)
returns void
language plpgsql
set search_path = public
as $$
begin
  perform public._insert_json('public.debt_payments'::regclass, p_payment || jsonb_build_object('user_id', auth.uid()));
  perform public._debt_tx(p_cashflow);
  perform public._debt_patch(p_debt_id, p_debt_update);
end;
$$;

create or replace function public.debt_edit(p_debt_id uuid, p_correction jsonb default null, p_update jsonb default '{}'::jsonb)
returns void
language plpgsql
set search_path = public
as $$
begin
  perform public._debt_tx(p_correction);
  perform public._debt_patch(p_debt_id, p_update);
end;
$$;

create or replace function public.debt_delete(p_debt_id uuid, p_reversals jsonb default '[]'::jsonb)
returns void
language plpgsql
set search_path = public
as $$
declare
  t jsonb;
begin
  for t in select * from jsonb_array_elements(coalesce(p_reversals, '[]'::jsonb)) loop
    perform public._debt_tx(t);
  end loop;
  delete from public.debt_payments where debt_id = p_debt_id;
  delete from public.debts where id = p_debt_id;
end;
$$;

revoke all on function public._insert_json(regclass, jsonb) from public;
revoke all on function public._debt_patch(uuid, jsonb) from public;
revoke all on function public._debt_tx(jsonb) from public;
grant execute on function public._insert_json(regclass, jsonb) to authenticated;
grant execute on function public._debt_patch(uuid, jsonb) to authenticated;
grant execute on function public._debt_tx(jsonb) to authenticated;
grant execute on function public.debt_create(jsonb, jsonb) to authenticated;
grant execute on function public.debt_pay(uuid, jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.debt_edit(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.debt_delete(uuid, jsonb) to authenticated;
