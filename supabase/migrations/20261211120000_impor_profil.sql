/* Susunan kolom e-statement yang dipelajari dari bacaan Avara AI (src/lib/impor/bacaTabel.js).

   Isinya hanya sidik judul tabel (huruf dari baris judul kolom) dan rentang posisi tiap kolom, tanpa nama,
   nomor rekening, atau transaksi. Karena itu satu susunan dipakai bersama semua pengguna: begitu satu orang
   berhasil mengimpor statement bank tertentu, berkas bank itu berikutnya dibaca tanpa AI.

   Susunan tidak pernah dipercaya begitu saja: klien memeriksa bentuknya, lalu hasil bacaannya harus lolos
   rantai saldo atau ringkasan bank. Susunan yang salah (atau sengaja dirusak) hanya membuat klien kembali
   ke Avara AI. Setiap pengguna hanya bisa menulis dan mengubah susunannya sendiri. Aman dijalankan ulang. */

create table if not exists public.impor_profil (
  id uuid primary key default gen_random_uuid(),
  fp text not null check (fp ~ '^[a-z]{8,400}$'),
  profil jsonb not null check (pg_column_size(profil) < 8000),
  dibuat_oleh uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dibuat timestamptz not null default now(),
  unique (fp, dibuat_oleh)
);

create index if not exists impor_profil_fp on public.impor_profil (fp, dibuat desc);

alter table public.impor_profil enable row level security;

drop policy if exists impor_profil_baca on public.impor_profil;
create policy impor_profil_baca on public.impor_profil
  for select to authenticated using (true);

drop policy if exists impor_profil_tulis on public.impor_profil;
create policy impor_profil_tulis on public.impor_profil
  for insert to authenticated with check (dibuat_oleh = auth.uid());

drop policy if exists impor_profil_ubah on public.impor_profil;
create policy impor_profil_ubah on public.impor_profil
  for update to authenticated using (dibuat_oleh = auth.uid()) with check (dibuat_oleh = auth.uid());
