/* Preferensi kategori per pengguna untuk kategori BAWAAN: sembunyikan (arsip) dan ikon pengganti.

   Kategori bawaan dipakai bersama semua pengguna (user_id kosong), jadi barisnya tidak boleh diubah. Preferensi
   disimpan terpisah: satu baris per (pengguna, kategori). Kategori buatan sendiri tidak memakai tabel ini; arsip
   dan ikonnya langsung di kolom `categories.archived_at` dan `categories.icon`.

   Tipe kolom `category_id` mengikuti tipe `categories.id` apa pun di database ini. Baris ikut terhapus bila
   kategorinya dihapus atau akunnya dihapus. Aman dijalankan berulang. */
do $$
declare
  tipe text;
begin
  select format_type(a.atttypid, a.atttypmod) into tipe
    from pg_catalog.pg_attribute a
   where a.attrelid = 'public.categories'::regclass and a.attname = 'id' and not a.attisdropped;

  execute format($f$
    create table if not exists public.category_prefs (
      user_id     uuid        not null default auth.uid() references auth.users (id) on delete cascade,
      category_id %s          not null references public.categories (id) on delete cascade,
      icon        text,
      hidden      boolean     not null default false,
      updated_at  timestamptz not null default now(),
      primary key (user_id, category_id)
    )
  $f$, tipe);
end $$;

alter table public.category_prefs enable row level security;

drop policy if exists category_prefs_own on public.category_prefs;
create policy category_prefs_own on public.category_prefs
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.category_prefs to authenticated;
