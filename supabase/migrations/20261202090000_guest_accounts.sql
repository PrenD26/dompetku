-- Mode tamu (login anonim Supabase): pembersihan tamu yang sudah tidak dipakai.
--
-- Sebelum memakai fitur ini nyalakan di Supabase (Authentication):
--   * Sign In / Providers → "Allow anonymous sign-ins"
--   * Sign In / Providers → "Allow manual linking"   (untuk "Tautkan akun")
-- Lokal: `enable_anonymous_sign_ins` dan `enable_manual_linking` di config.toml.
--
-- Tamu yang keluar tidak punya cara kembali, jadi barisnya menumpuk di
-- auth.users. Fungsi ini menghapus tamu yang tidak masuk selama `p_days` hari.
-- Tabel yang `on delete cascade` ke auth.users ikut terhapus; tamu yang gagal
-- dihapus (mis. terikat FK yang tidak cascade) dilewati, bukan menggagalkan semua.

create or replace function public.purge_stale_guests(p_days integer default 30)
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  r record;
  n integer := 0;
begin
  if p_days is null or p_days < 7 then
    raise exception 'p_days minimal 7';
  end if;

  for r in
    select id from auth.users
    where is_anonymous
      and coalesce(last_sign_in_at, created_at) < now() - make_interval(days => p_days)
  loop
    begin
      delete from auth.users where id = r.id;
      n := n + 1;
    exception when others then
      null;
    end;
  end loop;

  return n;
end;
$$;

revoke all on function public.purge_stale_guests(integer) from public, anon, authenticated;

comment on function public.purge_stale_guests(integer) is
  'Menghapus pengguna anonim (tamu) yang tidak masuk selama p_days hari. Jalankan lewat cron/service role.';

-- Jadwal harian (butuh ekstensi pg_cron; aktifkan di Database → Extensions):
-- select cron.schedule('purge-stale-guests', '17 3 * * *', $$select public.purge_stale_guests(30)$$);
