/* Kunci fungsi database (hasil audit RLS, 19 Des 2026).

   Temuan audit:
   - Semua tabel sudah ber-RLS dan policy-nya benar. Tidak ada yang diubah di sana.
   - Fungsi `security definer` di skema public bisa dipanggil lewat API oleh peran `anon` (siapa pun yang memegang
     kunci anon), karena hak EXECUTE bawaan. Fungsi pengguna memang sudah memeriksa `auth.uid()` di dalamnya, jadi
     tidak ada kebocoran data yang terbukti, tetapi permukaan serangannya tidak perlu terbuka.
   - `wipe_my_data` ("Hapus semua data") belum mencakup tabel yang ditambah sesudahnya: riwayat statement,
     preferensi kategori, dan profil impor tetap tersisa.

   Yang dilakukan migrasi ini:
   1. Fungsi yang dipanggil klien: cabut EXECUTE dari `public` dan `anon`, beri `authenticated` secara eksplisit.
      Tamu (login anonim) memakai peran `authenticated`, jadi tidak terpengaruh.
   2. Semua fungsi trigger di skema public: cabut EXECUTE dari `public`, `anon`, `authenticated`. Trigger tidak
      memeriksa hak EXECUTE saat berjalan, jadi tetap bekerja.
   3. Fungsi tugas terjadwal (`process_*`, `take_wealth_snapshot`, `apply_market_prices`, `purge_stale_guests`):
      dipastikan tetap tertutup. pg_cron berjalan sebagai pemilik, jadi tidak terpengaruh.
   4. `wipe_my_data` dilengkapi.

   `group_balance` dan `new_invite_code` hanya dicabut dari `anon`: fungsi lain di database bisa memanggilnya atas
   nama pengguna. Aman dijalankan berulang. */

-- 1. Fungsi yang dipanggil klien ------------------------------------------------------------------------------
revoke execute on function public.create_group(text, bigint, date) from public, anon;
revoke execute on function public.join_group(text) from public, anon;
revoke execute on function public.delete_group(uuid) from public, anon;
revoke execute on function public.group_stats(uuid) from public, anon;
revoke execute on function public.group_withdraw(uuid, uuid, bigint, text, date, time without time zone) from public, anon;
revoke execute on function public.kick_member(uuid, uuid) from public, anon;
revoke execute on function public.leave_group(uuid, uuid) from public, anon;
revoke execute on function public.regen_invite(uuid) from public, anon;
revoke execute on function public.transfer_leader(uuid, uuid) from public, anon;
revoke execute on function public.wipe_my_data(boolean, boolean) from public, anon;
revoke execute on function public.kamus_suara_baca() from public, anon;
revoke execute on function public.kamus_suara_pilih(text[], text, text) from public, anon;

-- Dipakai di dalam policy RLS (dijalankan atas nama pengguna), jadi `authenticated` harus tetap boleh.
revoke execute on function public.is_group_member(uuid) from public, anon;
revoke execute on function public.is_group_leader(uuid) from public, anon;
revoke execute on function public.shares_group(uuid) from public, anon;

revoke execute on function public.group_balance(uuid) from public, anon;
revoke execute on function public.new_invite_code() from public, anon;

grant execute on function public.create_group(text, bigint, date) to authenticated;
grant execute on function public.join_group(text) to authenticated;
grant execute on function public.delete_group(uuid) to authenticated;
grant execute on function public.group_stats(uuid) to authenticated;
grant execute on function public.group_withdraw(uuid, uuid, bigint, text, date, time without time zone) to authenticated;
grant execute on function public.kick_member(uuid, uuid) to authenticated;
grant execute on function public.leave_group(uuid, uuid) to authenticated;
grant execute on function public.regen_invite(uuid) to authenticated;
grant execute on function public.transfer_leader(uuid, uuid) to authenticated;
grant execute on function public.wipe_my_data(boolean, boolean) to authenticated;
grant execute on function public.kamus_suara_baca() to authenticated;
grant execute on function public.kamus_suara_pilih(text[], text, text) to authenticated;
grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.is_group_leader(uuid) to authenticated;
grant execute on function public.shares_group(uuid) to authenticated;
grant execute on function public.group_balance(uuid) to authenticated;
grant execute on function public.new_invite_code() to authenticated;

-- 2. Fungsi trigger: tidak pernah dipanggil lewat API --------------------------------------------------------
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig
      from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.prorettype = any (array['trigger'::regtype::oid, 'event_trigger'::regtype::oid])
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end
$$;

-- 3. Tugas terjadwal: tetap tertutup untuk semua peran API ---------------------------------------------------
revoke all on function public.process_recurring() from public, anon, authenticated;
revoke all on function public.process_group_payouts() from public, anon, authenticated;
revoke all on function public.take_wealth_snapshot() from public, anon, authenticated;
revoke all on function public.apply_market_prices() from public, anon, authenticated;
revoke all on function public.purge_stale_guests(integer) from public, anon, authenticated;

-- 4. wipe_my_data: lengkapi dengan tabel yang ditambah kemudian -----------------------------------------------
create or replace function public.wipe_my_data(p_keep_snapshots boolean default false, p_all boolean default false)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Tidak diizinkan'; end if;
  perform set_config('dompetku.bulk', '1', true);

  if p_all then
    /* Tabungan bersama: hapus yang dibuat pengguna (anggota, undangan, kategori,
       dan catatan ikut terhapus lewat cascade), lalu lepas keanggotaan di
       tabungan milik orang lain. Catatan bersama di grup orang lain dibiarkan
       karena itu buku besar bersama, bukan data pribadi. */
    delete from public.groups where owner_id = uid;
    delete from public.group_members where user_id = uid;

    delete from public.debt_payments where user_id = uid;
    delete from public.debts where user_id = uid;
    delete from public.savings_goal_entries where user_id = uid;
    delete from public.savings_goals where user_id = uid;
  end if;

  /* Riwayat statement bank (turunan transaksi dan wallet). Tanpa ini, impor ulang
     statement yang sama masih dianggap sudah dicocokkan setelah data dihapus. */
  delete from public.statement_lines where user_id = uid;
  delete from public.statement_imports where user_id = uid;

  /* Catatan pribadi dan turunannya. */
  delete from public.transactions where user_id = uid;
  delete from public.investments where user_id = uid;
  delete from public.investment_trades where user_id = uid;
  delete from public.recurring where user_id = uid;
  delete from public.budgets where user_id = uid;

  /* Kategori buatan pengguna. Kategori bawaan (user_id null) tetap ada. */
  delete from public.categories where user_id = uid;

  /* Wallet buatan pengguna; wallet `tunai` bawaan direset, bukan dihapus
     (trigger guard_accounts melarang menghapus/mengubah namanya). */
  delete from public.accounts where user_id = uid and kind <> 'tunai';
  update public.accounts set opening_balance = 0, archived_at = null
   where user_id = uid and kind = 'tunai';

  if p_all then
    /* Catatan suara dan preferensi yang tersimpan di server. */
    delete from public.voice_votes where user_id = uid;
    delete from public.category_prefs where user_id = uid;
    delete from public.impor_profil where dibuat_oleh = uid;
    update public.profiles set payday_day = null where id = uid;
  end if;

  if not p_keep_snapshots then
    delete from public.wealth_snapshots where user_id = uid;
  end if;
end
$function$;

/* `create or replace` mempertahankan hak akses, tetapi ditegaskan lagi supaya migrasi ini berdiri sendiri. */
revoke execute on function public.wipe_my_data(boolean, boolean) from public, anon;
grant execute on function public.wipe_my_data(boolean, boolean) to authenticated;
