/* Rekonsiliasi mutasi bank (versi lengkap).

   - Tautan rekonsiliasi disimpan di transaksi: `reconciled_at` dan `reconciled_ref`
     (sidik baris mutasi).
   - Riwayat statement disimpan di `statement_imports` dan `statement_lines` supaya
     impor ulang statement yang sama tidak menanyakan lagi baris yang sudah dicocokkan
     atau diabaikan.
   - `simpan_rekonsiliasi` menyimpan transaksi baru, transfer lama yang berubah,
     penyesuaian saldo awal, riwayat statement, tautan, dan pembaruan keterangan
     opsional dalam satu transaksi database.
   - `restore_backup_v3` memulihkan tabel riwayat statement bersama data lama. */

alter table public.transactions
  add column if not exists reconciled_at timestamptz,
  add column if not exists reconciled_ref text;

create index if not exists idx_transactions_reconciled_ref
  on public.transactions (user_id, reconciled_ref)
  where reconciled_ref is not null;

create table if not exists public.statement_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  wallet_id uuid,
  file_name text,
  period_from date,
  period_to date,
  closing_balance bigint,
  line_count integer not null default 0,
  matched_count integer not null default 0,
  imported_count integer not null default 0,
  ignored_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.statement_lines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  import_id uuid references public.statement_imports(id) on delete cascade,
  fingerprint text not null,
  occurred_on date,
  amount bigint,
  kind text,
  account_id uuid,
  note text,
  balance bigint,
  status text not null,
  tx_id uuid references public.transactions(id) on delete set null,
  trade_id uuid references public.investment_trades(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_statement_lines_fingerprint
  on public.statement_lines (user_id, fingerprint);
create index if not exists idx_statement_lines_import
  on public.statement_lines (import_id);
create index if not exists idx_statement_imports_user_created
  on public.statement_imports (user_id, created_at desc);

alter table public.statement_imports enable row level security;
alter table public.statement_lines enable row level security;

drop policy if exists statement_imports_owner on public.statement_imports;
create policy statement_imports_owner on public.statement_imports
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists statement_lines_owner on public.statement_lines;
create policy statement_lines_owner on public.statement_lines
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on public.statement_imports to authenticated;
grant select, insert, update, delete on public.statement_lines to authenticated;

/* Simpan impor + rekonsiliasi atomik. `p_rows`, `p_pairs`, `p_account`, `p_opening`
   mengikuti tata cara `impor_transaksi` (lihat hutang_atomik untuk pola _insert_json). */
create or replace function public.simpan_rekonsiliasi(
  p_rows jsonb default '[]'::jsonb,
  p_pairs jsonb default '[]'::jsonb,
  p_account uuid default null,
  p_opening bigint default null,
  p_import jsonb default null,
  p_lines jsonb default '[]'::jsonb
)
returns void
language plpgsql
set search_path to ''
as $$
declare
  uid uuid := auth.uid();
  r jsonb;
  pair jsonb;
  ln jsonb;
  imp jsonb := p_import;
  v_import uuid;
begin
  if uid is null then raise exception 'Tidak diizinkan'; end if;
  perform set_config('dompetku.impor', '1', true);

  for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
    if r is null or r = 'null'::jsonb then continue; end if;
    perform public._insert_json('public.transactions'::regclass, (r - 'user_id') || jsonb_build_object('user_id', uid));
  end loop;

  for pair in select * from jsonb_array_elements(coalesce(p_pairs, '[]'::jsonb)) loop
    if pair is null or pair = 'null'::jsonb then continue; end if;
    update public.transactions
       set kind = 'transfer',
           account_id = nullif(pair->>'account_id', '')::uuid,
           to_account_id = nullif(pair->>'to_account_id', '')::uuid
     where id = (pair->>'id')::uuid and user_id = uid;
  end loop;

  if p_account is not null then
    update public.accounts
       set opening_balance = coalesce(p_opening, 0)
     where id = p_account and user_id = uid;
  end if;

  if imp is not null and imp <> 'null'::jsonb and imp <> '{}'::jsonb then
    v_import := coalesce(nullif(imp->>'id', '')::uuid, gen_random_uuid());
    imp := (imp - 'user_id') || jsonb_build_object('id', v_import, 'user_id', uid);
    perform public._insert_json('public.statement_imports'::regclass, imp);
  end if;

  for ln in select * from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) loop
    if ln is null or ln = 'null'::jsonb then continue; end if;

    if v_import is not null then
      perform public._insert_json('public.statement_lines'::regclass,
        (ln - 'user_id' - 'update_note')
        || jsonb_build_object(
             'user_id', uid,
             'import_id', v_import,
             'account_id', nullif(ln->>'account_id', ''),
             'tx_id', nullif(ln->>'tx_id', ''),
             'trade_id', nullif(ln->>'trade_id', '')));
    end if;

    if nullif(ln->>'tx_id', '') is not null then
      if ln->>'status' in ('matched', 'transfer', 'imported') then
        update public.transactions
           set reconciled_at = coalesce(reconciled_at, now()),
               reconciled_ref = coalesce(nullif(ln->>'fingerprint', ''), reconciled_ref)
         where id = (ln->>'tx_id')::uuid and user_id = uid;
      end if;
      if coalesce((ln->>'update_note')::boolean, false) and nullif(ln->>'note', '') is not null then
        update public.transactions
           set note = ln->>'note'
         where id = (ln->>'tx_id')::uuid and user_id = uid;
      end if;
    end if;
  end loop;
end $$;

/* Pemulihan cadangan versi 3: versi 2 + riwayat rekonsiliasi. Bila berkas cadangan
   lama belum punya tabel statement, data statement saat ini dipertahankan. */
create or replace function public.restore_backup_v3(p jsonb)
returns void
language plpgsql
set search_path to ''
as $$
declare
  uid uuid := auth.uid();
  d jsonb := p->'data';
begin
  if uid is null then raise exception 'Tidak diizinkan'; end if;
  if d is null then raise exception 'Berkas cadangan tidak valid'; end if;

  if not d ? 'statement_imports' then
    d := d || jsonb_build_object(
      'statement_imports', coalesce((select jsonb_agg(to_jsonb(x)) from public.statement_imports x where x.user_id = uid), '[]'::jsonb));
  end if;
  if not d ? 'statement_lines' then
    d := d || jsonb_build_object(
      'statement_lines', coalesce((select jsonb_agg(to_jsonb(x)) from public.statement_lines x where x.user_id = uid), '[]'::jsonb));
  end if;

  delete from public.statement_lines where user_id = uid;
  delete from public.statement_imports where user_id = uid;

  perform public.restore_backup_v2(p);

  perform public._restore_rows('public.statement_imports', d->'statement_imports', uid);
  perform public._restore_rows('public.statement_lines',
    (select jsonb_agg(
        (l - 'user_id')
        || case when l->>'import_id' is not null
                 and not exists (select 1 from public.statement_imports si where si.id::text = l->>'import_id' and si.user_id = uid)
                then '{"import_id": null}'::jsonb else '{}'::jsonb end
        || case when l->>'tx_id' is not null
                 and not exists (select 1 from public.transactions t where t.id::text = l->>'tx_id' and t.user_id = uid)
                then '{"tx_id": null}'::jsonb else '{}'::jsonb end
        || case when l->>'trade_id' is not null
                 and not exists (select 1 from public.investment_trades tr where tr.id::text = l->>'trade_id' and tr.user_id = uid)
                then '{"trade_id": null}'::jsonb else '{}'::jsonb end
        || case when l->>'account_id' is not null
                 and not exists (select 1 from public.accounts a where a.id::text = l->>'account_id' and a.user_id = uid)
                then '{"account_id": null}'::jsonb else '{}'::jsonb end)
       from jsonb_array_elements(coalesce(d->'statement_lines', '[]'::jsonb)) l), uid);
end $$;

revoke all on function public.simpan_rekonsiliasi(jsonb, jsonb, uuid, bigint, jsonb, jsonb) from public;
grant execute on function public.simpan_rekonsiliasi(jsonb, jsonb, uuid, bigint, jsonb, jsonb) to authenticated;
revoke all on function public.restore_backup_v3(jsonb) from public;
grant execute on function public.restore_backup_v3(jsonb) to authenticated;
