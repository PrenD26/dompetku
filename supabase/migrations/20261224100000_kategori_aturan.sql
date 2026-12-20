/* Aturan kategori buatan pengguna: "kalau catatan memuat kata X, sarankan kategori Y".

   Satu baris per aturan. Dipakai di form Catat, impor, catat suara, dan balasan notifikasi dengan cara digabung
   ke aturan yang dipelajari dari riwayat; aturan buatan sendiri selalu didahulukan (lihat
   `src/lib/finance/kategoriAturan.js`). Hanya saran, tidak pernah menyimpan transaksi sendiri.

   `keyword` disimpan huruf kecil dan spasi dirapikan oleh klien; unik per (pengguna, jenis, kata). Tipe
   `category_id` mengikuti tipe `categories.id` apa pun di database ini. Baris ikut terhapus bila kategorinya
   atau akunnya dihapus. Aman dijalankan berulang. */
do $$
declare
  tipe text;
begin
  select format_type(a.atttypid, a.atttypmod) into tipe
    from pg_catalog.pg_attribute a
   where a.attrelid = 'public.categories'::regclass and a.attname = 'id' and not a.attisdropped;

  execute format($f$
    create table if not exists public.category_rules (
      id          uuid        primary key default gen_random_uuid(),
      user_id     uuid        not null default auth.uid() references auth.users (id) on delete cascade,
      kind        text        not null check (kind in ('pengeluaran', 'pemasukan')),
      keyword     text        not null check (char_length(keyword) between 1 and 40),
      category_id %s          not null references public.categories (id) on delete cascade,
      created_at  timestamptz not null default now(),
      unique (user_id, kind, keyword)
    )
  $f$, tipe);
end $$;

alter table public.category_rules enable row level security;

drop policy if exists category_rules_own on public.category_rules;
create policy category_rules_own on public.category_rules
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.category_rules to authenticated;
