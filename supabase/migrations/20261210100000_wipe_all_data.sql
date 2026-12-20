/* Operasi massal juga melewati pemeriksaan kepemilikan investasi: saat semua
   trade ikut terhapus bersama investasinya, urutan penghapusan bisa membuat
   saldo berjalan sempat negatif. */
create or replace function public.check_holdings()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare inv uuid; minrun numeric;
begin
  if coalesce(current_setting('dompetku.bulk', true), '') = '1' then return null; end if;
  if tg_op = 'DELETE' then inv := old.investment_id; else inv := new.investment_id; end if;
  if not exists (select 1 from public.investments where id = inv) then return null; end if;
  select min(run) into minrun from (
    select sum(case when kind = 'beli' then quantity else -quantity end)
           over (order by occurred_on, created_at, id) as run
    from public.investment_trades where investment_id = inv
  ) s;
  if coalesce(minrun, 0) < 0 then
    raise exception 'Jumlah yang dijual melebihi jumlah yang dimiliki';
  end if;
  return null;
end
$function$;

create or replace function public.check_group_balance()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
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

/* Versi lama hanya punya satu parameter. Hapus dulu supaya tidak ada dua
   overload dengan nilai bawaan (PostgREST bisa menolak panggilan tanpa argumen
   sebagai ambigu). */
drop function if exists public.wipe_my_data(boolean);

/* "Hapus semua data" harus benar-benar mengosongkan data pengguna, bukan hanya
   transaksi dan wallet. Versi lama meninggalkan hutang/piutang, tujuan tabungan,
   tabungan bersama, kategori, snapshot (bila diminta), catatan suara, dan hari
   gajian.

   `p_all` sengaja terpisah karena fungsi ini juga dipanggil `restore_backup`
   sebelum memulihkan cadangan. Cadangan tidak memuat hutang/piutang, tabungan
   bersama, atau catatan suara, jadi restore tidak boleh ikut menghapusnya.
   Pemanggil "Hapus semua data" dan keluar sebagai tamu mengirim `p_all = true`.

   Yang TIDAK dihapus: identitas akun (profiles.full_name/avatar_url), wallet
   bawaan `tunai` (hanya saldo awal dan arsipnya yang direset), serta cadangan
   di Drive. Tabungan bersama milik orang lain tidak dihapus; keanggotaan
   pengguna di sana yang dilepas supaya tidak tertaut lagi.

   `dompetku.bulk` membuat trigger `block_archived_delete` mengizinkan
   penghapusan catatan yang memakai wallet terarsip, dan membuat pemeriksaan
   saldo berjalan pada trade/grup massal tidak gagal di tengah cascade. Fungsi
   ini milik postgres (security definer), jadi RLS tidak menghalangi
   penghapusan `groups` yang tidak punya policy DELETE untuk klien. */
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
    update public.profiles set payday_day = null where id = uid;
  end if;

  if not p_keep_snapshots then
    delete from public.wealth_snapshots where user_id = uid;
  end if;
end
$function$;
