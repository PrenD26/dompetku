/* Kunci fungsi database yang terlewat di 20261223120000_kunci_fungsi_rpc.

   Fungsi di bawah dipanggil klien lewat `supabase.rpc(...)` tetapi tidak ikut dicabut hak EXECUTE-nya dari
   `public` dan `anon` (hasil audit skema 21 Des 2026). Semuanya memeriksa `auth.uid()` di dalamnya, jadi tidak ada
   kebocoran data yang terbukti; ini hanya menutup permukaan yang tidak perlu terbuka. Tamu (login anonim) memakai
   peran `authenticated`, jadi tidak terpengaruh.

   Dicari lewat nama (semua overload), jadi tidak bergantung pada tanda tangan fungsinya. Fungsi yang belum ada
   dilewati. Aman dijalankan ulang. */

do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig
      from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = any (array[
         'archive_wallet', 'delete_category', 'skip_recurring', 'confirm_recurring', 'add_investment', 'group_deposit'
       ])
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end
$$;
