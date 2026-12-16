/* Pemulihan cadangan lengkap.

   `restore_backup` lama menyebut kolom satu per satu, jadi kolom yang ditambahkan belakangan (jam transaksi, ikon
   kategori, tampilan wallet, kantong, frekuensi jadwal, dll.) hilang saat dipulihkan. Versi 2 mengisi setiap kolom
   yang ada di berkas, dan memulihkan hutang piutang serta target tabungan dalam satu transaksi: gagal di tengah =
   tidak ada data yang berubah.

   Bagian yang tidak ada di berkas (cadangan lama tanpa hutang piutang) dipertahankan dari data saat ini. */

create or replace function public._restore_rows(p_table regclass, p_rows jsonb, p_uid uuid)
returns void
language plpgsql
set search_path to ''
as $$
declare
  rows jsonb;
  cols text;
begin
  select jsonb_agg(r || jsonb_build_object('user_id', p_uid)) into rows
    from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) r;
  if rows is null then return; end if;

  select string_agg(format('%I', a.attname), ', ') into cols
    from pg_catalog.pg_attribute a
   where a.attrelid = p_table and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
     and a.attname in (select k from jsonb_array_elements(rows) r, jsonb_object_keys(r) k);

  execute format('insert into %s (%s) select %s from jsonb_populate_recordset(null::%s, $1)', p_table, cols, cols, p_table)
    using rows;
end $$;

create or replace function public.restore_backup_v2(p jsonb)
returns void
language plpgsql
set search_path to ''
as $$
declare
  uid uuid := auth.uid();
  d jsonb := p->'data';
  old_t text;
  new_t uuid;
  cash jsonb;
  cols text;
  /* Saldo sementara supaya pemeriksaan saldo tidak menolak urutan pengisian; diganti nilai asli di akhir. */
  sementara constant bigint := 1000000000000000;
begin
  if uid is null then raise exception 'Tidak diizinkan'; end if;
  if coalesce((p->>'version')::int, 0) <> 1 or d is null or jsonb_typeof(d->'accounts') is distinct from 'array'
     or jsonb_typeof(d->'transactions') is distinct from 'array' then
    raise exception 'Berkas cadangan tidak valid';
  end if;

  /* 1. Simpan dulu bagian yang tidak ada di berkas. */
  if not d ? 'debts' then
    d := d || jsonb_build_object(
      'debts', coalesce((select jsonb_agg(to_jsonb(x)) from public.debts x where x.user_id = uid), '[]'::jsonb),
      'debt_payments', coalesce((select jsonb_agg(to_jsonb(x)) from public.debt_payments x where x.user_id = uid), '[]'::jsonb));
  end if;
  if not d ? 'savings_goals' then
    d := d || jsonb_build_object(
      'savings_goals', coalesce((select jsonb_agg(to_jsonb(x)) from public.savings_goals x where x.user_id = uid), '[]'::jsonb));
  end if;
  if not d ? 'savings_goal_entries' then
    d := d || jsonb_build_object(
      'savings_goal_entries', coalesce((select jsonb_agg(to_jsonb(x)) from public.savings_goal_entries x where x.user_id = uid), '[]'::jsonb));
  end if;

  /* 2. Kosongkan data lama. */
  delete from public.debt_payments where user_id = uid;
  delete from public.debts where user_id = uid;
  delete from public.savings_goal_entries where user_id = uid;
  delete from public.savings_goals where user_id = uid;
  perform set_config('dompetku.impor', '1', true);
  perform public.wipe_my_data(true);

  /* 3. Wallet Tunai sudah ada di akun: samakan semua rujukan ke id miliknya. */
  select id into new_t from public.accounts where user_id = uid and kind = 'tunai';
  select a->>'id' into old_t from jsonb_array_elements(d->'accounts') a where a->>'kind' = 'tunai' limit 1;
  if old_t is not null and new_t is not null and old_t <> new_t::text then
    d := replace(d::text, old_t, new_t::text)::jsonb;
  end if;

  /* 4. Wallet (induk, arsip, dan saldo awal dipasang di akhir). */
  perform public._restore_rows('public.accounts',
    (select jsonb_agg(a || jsonb_build_object('opening_balance', sementara, 'induk_id', null, 'archived_at', null))
       from jsonb_array_elements(d->'accounts') a where a->>'kind' <> 'tunai'), uid);

  select a into cash from jsonb_array_elements(d->'accounts') a where a->>'kind' = 'tunai' limit 1;
  select string_agg(format('%1$I = r.%1$I', a.attname), ', ') into cols
    from pg_catalog.pg_attribute a
   where a.attrelid = 'public.accounts'::regclass and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
     and a.attname not in ('id', 'user_id', 'name', 'kind', 'opening_balance', 'induk_id', 'archived_at')
     and cash ? a.attname;
  if cols is not null then
    execute format('update public.accounts x set %s from jsonb_populate_record(null::public.accounts, $1) r where x.id = $2', cols)
      using cash, new_t;
  end if;
  update public.accounts set opening_balance = sementara where id = new_t;

  /* 5. Data utama. */
  perform public._restore_rows('public.categories', d->'categories', uid);
  perform public._restore_rows('public.investments', d->'investments', uid);

  perform public._restore_rows('public.transactions',
    (select jsonb_agg(
        t
        || jsonb_build_object(
             'category_id', nullif(t->>'category_id', ''),
             'to_account_id', nullif(t->>'to_account_id', ''))
        /* grup yang sudah tidak ada, atau transaksi induk biaya admin yang dikeluarkan di pratinjau */
        || case when t->>'group_id' is not null
                 and not exists (select 1 from public.groups g where g.id::text = t->>'group_id')
                then '{"group_id": null}'::jsonb else '{}'::jsonb end
        || case when t->>'fee_of' is not null
                 and not exists (select 1 from jsonb_array_elements(d->'transactions') u where u->>'id' = t->>'fee_of')
                then '{"fee_of": null}'::jsonb else '{}'::jsonb end)
       from jsonb_array_elements(d->'transactions') t), uid);

  perform public._restore_rows('public.investment_trades', d->'investment_trades', uid);
  perform public._restore_rows('public.budgets', d->'budgets', uid);
  perform public._restore_rows('public.recurring',
    (select jsonb_agg(r || '{"last_error": null}'::jsonb) from jsonb_array_elements(d->'recurring') r), uid);

  /* 6. Target tabungan dan hutang piutang. Rujukan ke wallet yang tidak ada dikosongkan. */
  perform public._restore_rows('public.savings_goals',
    (select jsonb_agg(case when exists (select 1 from public.accounts a where a.id::text = g->>'account_id')
                           then g else g || '{"account_id": null}'::jsonb end)
       from jsonb_array_elements(d->'savings_goals') g where (g->>'target_amount')::numeric > 0), uid);
  perform public._restore_rows('public.savings_goal_entries',
    (select jsonb_agg(case when exists (select 1 from public.accounts a where a.id::text = e->>'account_id')
                           then e else e || '{"account_id": null}'::jsonb end)
       from jsonb_array_elements(d->'savings_goal_entries') e
      where exists (select 1 from public.savings_goals g where g.id::text = e->>'goal_id')), uid);
  perform public._restore_rows('public.debts',
    (select jsonb_agg(case when exists (select 1 from public.accounts a where a.id::text = x->>'wallet_id')
                           then x else x || '{"wallet_id": null}'::jsonb end)
       from jsonb_array_elements(d->'debts') x), uid);
  perform public._restore_rows('public.debt_payments',
    (select jsonb_agg(case when exists (select 1 from public.accounts a where a.id::text = x->>'wallet_id')
                           then x else x || '{"wallet_id": null}'::jsonb end)
       from jsonb_array_elements(d->'debt_payments') x
      where exists (select 1 from public.debts h where h.id::text = x->>'debt_id')), uid);

  /* 7. Harga investasi ditimpa trigger saat transaksinya masuk: kembalikan, lalu sambungkan setoran bersama. */
  update public.investments i
     set current_price = nullif(x->>'current_price', '')::bigint, price_source = x->>'price_source',
         price_updated_at = coalesce((x->>'price_updated_at')::date, i.price_updated_at),
         price_set_at = nullif(x->>'price_set_at', '')::timestamptz
    from jsonb_array_elements(coalesce(d->'investments', '[]'::jsonb)) x
   where i.id = (x->>'id')::uuid;
  perform public.restore_deposit_terms(jsonb_build_object('data', d));

  /* 8. Saldo awal asli, kantong, lalu arsip (kantong lebih dulu daripada induknya). */
  update public.accounts a set opening_balance = coalesce((x->>'opening_balance')::bigint, 0)
    from jsonb_array_elements(d->'accounts') x
   where a.id = (case when x->>'kind' = 'tunai' then new_t else (x->>'id')::uuid end);
  update public.accounts set opening_balance = 0 where id = new_t and cash is null;
  update public.accounts a set induk_id = (x->>'induk_id')::uuid
    from jsonb_array_elements(d->'accounts') x
   where a.id = (x->>'id')::uuid and x->>'induk_id' is not null;
  update public.accounts a set archived_at = (x->>'archived_at')::timestamptz
    from jsonb_array_elements(d->'accounts') x
   where a.id = (x->>'id')::uuid and x->>'archived_at' is not null and x->>'induk_id' is not null;
  update public.accounts a set archived_at = (x->>'archived_at')::timestamptz
    from jsonb_array_elements(d->'accounts') x
   where a.id = (x->>'id')::uuid and x->>'archived_at' is not null and x->>'induk_id' is null;

  if d->'profile' ? 'payday_day' then
    update public.profiles
       set payday_day = case when (d->'profile'->>'payday_day')::int between 2 and 31
                             then (d->'profile'->>'payday_day')::int end
     where id = uid;
  end if;
end $$;

revoke all on function public._restore_rows(regclass, jsonb, uuid) from public;
revoke all on function public.restore_backup_v2(jsonb) from public;
grant execute on function public._restore_rows(regclass, jsonb, uuid) to authenticated;
grant execute on function public.restore_backup_v2(jsonb) to authenticated;
