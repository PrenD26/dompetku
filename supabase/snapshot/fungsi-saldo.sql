/* SNAPSHOT, BUKAN MIGRASI: jangan dijalankan. Salinan definisi fungsi aturan saldo yang aktif di database produksi,
   diambil 21 Des 2026 lewat `pg_get_functiondef`. Dipakai untuk membaca aturannya dan untuk tes
   (`npm run test:skema`). Penjelasannya ada di docs/aturan-saldo.md. Perbarui berkas ini setiap fungsinya diubah. */

CREATE OR REPLACE FUNCTION public.check_balance()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare saldo bigint; arsip timestamptz;
begin
  /* Impor e-statement (impor_transaksi) boleh membuat saldo sempat atau tetap minus. */
  if coalesce(current_setting('dompetku.impor', true), '') = '1' then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  select archived_at into arsip from public.accounts where id = new.account_id;
  if arsip is not null then raise exception 'Wallet sudah diarsipkan'; end if;
  if new.to_account_id is not null then
    select archived_at into arsip from public.accounts where id = new.to_account_id;
    if arsip is not null then raise exception 'Wallet tujuan sudah diarsipkan'; end if;
  end if;
  if new.kind in ('pengeluaran', 'transfer') and coalesce(new.group_dir, '') <> 'in' then
    select b.balance into saldo from public.account_balances b where b.id = new.account_id;
    if coalesce(saldo, 0) < new.amount then raise exception 'Saldo tidak mencukupi'; end if;
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.check_group_balance()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare gid uuid;
begin
  /* Operasi massal internal (wipe_my_data) menghapus grup beserta seluruh
     catatannya. Saat cascade, saldo bisa sempat negatif di tengah jalan
     tergantung urutan baris yang dihapus; itu bukan transaksi pengguna. */
  if coalesce(current_setting('dompetku.bulk', true), '') = '1' then return null; end if;
  if tg_op = 'DELETE' then gid := old.group_id; else gid := new.group_id; end if;
  if not exists (select 1 from public.groups where id = gid) then return null; end if;
  if public.group_balance(gid) < 0 then
    raise exception 'Saldo tabungan tidak mencukupi';
  end if;
  return null;
end
$function$;

CREATE OR REPLACE FUNCTION public.check_tx_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare bad int;
begin
  /* Impor e-statement (impor_transaksi) boleh membuat saldo sempat atau tetap minus. */
  if coalesce(current_setting('dompetku.impor', true), '') = '1' then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if old.group_id is not null and pg_trigger_depth() = 1 then
    raise exception 'Setoran tabungan bersama diubah dari halaman tabungan bersama.';
  end if;
  if exists (select 1 from public.accounts where archived_at is not null
             and id in (old.account_id, coalesce(old.to_account_id, old.account_id),
                        new.account_id, coalesce(new.to_account_id, new.account_id))) then
    raise exception 'Catatan ini memakai wallet yang diarsipkan. Pulihkan wallet dulu sebelum mengubahnya.';
  end if;
  select count(*) into bad from public.account_balances b
   where b.balance < 0
     and b.id in (old.account_id, coalesce(old.to_account_id, old.account_id),
                  new.account_id, coalesce(new.to_account_id, new.account_id));
  if bad > 0 then raise exception 'Saldo tidak mencukupi'; end if;
  return null;
end $function$;
