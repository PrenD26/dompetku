-- Jam pada catatan tabungan bersama.
--
-- `group_transactions` menyimpan catatan milik grup, sedangkan setoran dan
-- penarikan juga membuat satu baris di `transactions` lewat RPC. Keduanya
-- perlu kolom jam supaya riwayat grup dan riwayat wallet menampilkan waktu yang
-- sama.
--
-- Parameter `p_time` diberi nilai bawaan NULL supaya aplikasi versi lama yang
-- masih memanggil tanpa jam tetap jalan. Fungsi lama di-drop lebih dulu karena
-- penambahan parameter mengubah signature; membiarkan keduanya membuat
-- panggilan tanpa jam jadi ambigu.
begin;

alter table public.group_transactions
  add column if not exists occurred_time time without time zone;

comment on column public.group_transactions.occurred_time is
  'Jam catatan tabungan bersama (waktu lokal, tanpa zona waktu). NULL untuk catatan lama.';

create or replace function public.group_tx_sync()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if tg_op = 'DELETE' then
    if old.ref_tx is not null and exists (select 1 from public.groups where id = old.group_id) then
      delete from public.transactions where id = old.ref_tx;
    end if;
    return null;
  end if;
  if new.ref_tx is not null
     and (new.amount <> old.amount
          or new.occurred_on <> old.occurred_on
          or new.occurred_time is distinct from old.occurred_time) then
    update public.transactions
       set amount = new.amount,
           occurred_on = new.occurred_on,
           occurred_time = new.occurred_time
     where id = new.ref_tx;
  end if;
  return null;
end $function$;

drop function if exists public.group_deposit(uuid, uuid, bigint, text, text, date);

create function public.group_deposit(
  p_group uuid,
  p_account uuid,
  p_amount bigint,
  p_category text,
  p_note text,
  p_date date,
  p_time time default null
)
returns uuid
language plpgsql
set search_path to ''
as $function$
declare gname text; txid uuid := gen_random_uuid(); gid uuid;
begin
  if not public.is_group_member(p_group) then raise exception 'Kamu bukan anggota tabungan ini'; end if;
  select name into gname from public.groups where id = p_group;
  insert into public.transactions (id, kind, account_id, amount, note, occurred_on, occurred_time, group_id)
  values (txid, 'transfer', p_account, p_amount,
          coalesce(nullif(trim(p_note), ''), 'Setoran ke ' || gname), p_date, p_time, p_group);
  insert into public.group_transactions (group_id, user_id, kind, amount, category, note, occurred_on, occurred_time, ref_tx)
  values (p_group, auth.uid(), 'pemasukan', p_amount, nullif(p_category, ''), nullif(trim(p_note), ''), p_date, p_time, txid)
  returning id into gid;
  return gid;
end $function$;

drop function if exists public.group_withdraw(uuid, uuid, bigint, text, date);

create function public.group_withdraw(
  p_group uuid,
  p_account uuid,
  p_amount bigint,
  p_note text,
  p_date date,
  p_time time default null
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare uid uuid := auth.uid(); gname text; wname text; share bigint;
        txid uuid := gen_random_uuid(); gid uuid;
begin
  if uid is null then raise exception 'Tidak diizinkan'; end if;
  if not exists (select 1 from public.group_members
                 where group_id = p_group and user_id = uid and left_at is null) then
    raise exception 'Kamu bukan anggota tabungan ini';
  end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Nominal harus lebih dari 0'; end if;
  select name into wname from public.accounts where id = p_account and user_id = uid and archived_at is null;
  if wname is null then raise exception 'Wallet tujuan tidak valid'; end if;
  perform 1 from public.groups where id = p_group for update;
  select coalesce(sum(case kind when 'pemasukan' then amount else -amount end), 0) into share
    from public.group_transactions where group_id = p_group and user_id = uid;
  if p_amount > share then raise exception 'Penarikan melebihi bagianmu di tabungan ini'; end if;
  if p_amount > public.group_balance(p_group) then raise exception 'Saldo tabungan tidak mencukupi'; end if;
  select name into gname from public.groups where id = p_group;
  insert into public.transactions (id, user_id, kind, account_id, amount, note, occurred_on, occurred_time, group_id, group_dir)
  values (txid, uid, 'transfer', p_account, p_amount,
          coalesce(nullif(trim(p_note), ''), 'Penarikan dari ' || gname), p_date, p_time, p_group, 'in');
  insert into public.group_transactions (group_id, user_id, kind, amount, category, note, occurred_on, occurred_time, ref_tx)
  values (p_group, uid, 'penarikan', p_amount, 'Penarikan', nullif(trim(p_note), ''), p_date, p_time, txid)
  returning id into gid;
  return gid;
end $function$;

commit;
