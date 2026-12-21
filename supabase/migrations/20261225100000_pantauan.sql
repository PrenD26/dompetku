/* Daftar pantauan (bintang di tab Pasar) per pengguna, supaya ikut ke perangkat lain.

   Satu baris per (pengguna, kode saham). Hanya kode emiten empat huruf/angka, sama dengan yang diterima aplikasi.
   Baris ikut terhapus bila akunnya dihapus; `wipe_my_data(p_all => true)` juga menghapusnya.
   Aplikasi tetap jalan tanpa tabel ini (daftar tersimpan di perangkat saja) sampai migrasi dijalankan.
   Aman dijalankan berulang. */
create table if not exists public.watchlist_items (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  code       text        not null check (code ~ '^[A-Z0-9]{4}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, code)
);

alter table public.watchlist_items enable row level security;

drop policy if exists watchlist_items_own on public.watchlist_items;
create policy watchlist_items_own on public.watchlist_items
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.watchlist_items from public, anon;
grant select, insert, update, delete on public.watchlist_items to authenticated;

/* wipe_my_data: salinan dari 20261223120000 ditambah penghapusan daftar pantauan. */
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
    delete from public.watchlist_items where user_id = uid;
    delete from public.impor_profil where dibuat_oleh = uid;
    update public.profiles set payday_day = null where id = uid;
  end if;

  if not p_keep_snapshots then
    delete from public.wealth_snapshots where user_id = uid;
  end if;
end
$function$;

revoke execute on function public.wipe_my_data(boolean, boolean) from public, anon;
grant execute on function public.wipe_my_data(boolean, boolean) to authenticated;
