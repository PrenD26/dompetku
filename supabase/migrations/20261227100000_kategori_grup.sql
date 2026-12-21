/* Grup kategori: lapisan pengelompokan di atas kategori ("Kebutuhan", "Keinginan", …).

   Transaksi, anggaran, aturan, impor, dan suara tetap menunjuk SATU kategori; grup hanya dipakai untuk
   menampilkan (daftar Kategori di Kekayaan) dan merekap (Statistik > Per grup). Per pengguna, jadi kategori
   bawaan yang dipakai bersama tidak diubah.

   - `category_groups`: grup milik pengguna, per jenis (pengeluaran/pemasukan), nama unik per jenis.
   - `category_group_map`: kategori mana masuk grup mana (kategori bawaan maupun buatan sendiri). Tanpa baris =
     "Tanpa grup". Satu kategori hanya di satu grup. Baris ikut terhapus bila grup atau kategorinya dihapus.

   Tipe `category_id` mengikuti tipe `categories.id` apa pun di database ini. Aman dijalankan berulang. */
create table if not exists public.category_groups (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text        not null check (kind in ('pengeluaran', 'pemasukan')),
  name       text        not null check (char_length(name) between 1 and 30),
  position   integer     not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, kind, name)
);

do $$
declare
  tipe text;
begin
  select format_type(a.atttypid, a.atttypmod) into tipe
    from pg_catalog.pg_attribute a
   where a.attrelid = 'public.categories'::regclass and a.attname = 'id' and not a.attisdropped;

  execute format($f$
    create table if not exists public.category_group_map (
      user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
      category_id %s   not null references public.categories (id) on delete cascade,
      group_id    uuid not null references public.category_groups (id) on delete cascade,
      primary key (user_id, category_id)
    )
  $f$, tipe);
end $$;

create index if not exists category_group_map_group_idx on public.category_group_map (group_id);

alter table public.category_groups enable row level security;
alter table public.category_group_map enable row level security;

drop policy if exists category_groups_own on public.category_groups;
create policy category_groups_own on public.category_groups
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists category_group_map_own on public.category_group_map;
create policy category_group_map_own on public.category_group_map
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.category_groups to authenticated;
grant select, insert, update, delete on public.category_group_map to authenticated;
