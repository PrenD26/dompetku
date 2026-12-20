/* Kantong fase 4 (docs/kantong.md): wallet induk yang masih punya kantong aktif tidak boleh diarsipkan.
   Aplikasi sudah menahannya di layar Kelola; ini sabuk pengaman di database (mis. dari klien lama).
   Kantong yang sudah diarsipkan tidak dihitung. Menghapus wallet sengaja tidak dijaga di sini: "Hapus semua
   data" menghapus banyak wallet sekaligus, dan kantong yang induknya terhapus otomatis jadi wallet biasa
   (`on delete set null`). Aman dijalankan ulang. */

create or replace function public.accounts_cek_arsip() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  ada int;
begin
  if new.archived_at is null or old.archived_at is not null then return new; end if;
  select count(*) into ada from public.accounts where induk_id = new.id and archived_at is null;
  if ada > 0 then
    raise exception 'Wallet ini masih punya % kantong aktif. Arsipkan atau lepas kantongnya dulu.', ada;
  end if;
  return new;
end
$$;

drop trigger if exists accounts_cek_arsip on public.accounts;
create trigger accounts_cek_arsip
  before update of archived_at on public.accounts
  for each row execute function public.accounts_cek_arsip();
