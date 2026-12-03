-- Tujuan tabungan pribadi + siklus anggaran mengikuti tanggal gajian.
--
-- Jalankan dengan `supabase db push` (atau tempel ke SQL Editor). Keduanya
-- penambahan murni: satu tabel baru dan satu kolom nullable di `profiles`.
--
-- Satu tujuan = satu wallet. Progresnya adalah saldo wallet itu (sumber angka
-- yang sama dengan Ringkasan), jadi tidak ada "saldo tujuan" kedua yang bisa
-- berbeda dari saldo wallet. Karena itu (user_id, account_id) unik: dua tujuan
-- tidak boleh menunjuk wallet yang sama dan menghitung uang yang sama dua kali.

create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  target_amount numeric not null check (target_amount > 0),
  target_date date,
  account_id uuid not null references public.accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, account_id)
);

create index if not exists savings_goals_user_idx
  on public.savings_goals (user_id, created_at);

alter table public.savings_goals enable row level security;

drop policy if exists savings_goals_select_own on public.savings_goals;
create policy savings_goals_select_own on public.savings_goals
  for select using ((select auth.uid()) = user_id);

drop policy if exists savings_goals_insert_own on public.savings_goals;
create policy savings_goals_insert_own on public.savings_goals
  for insert with check ((select auth.uid()) = user_id);

drop policy if exists savings_goals_update_own on public.savings_goals;
create policy savings_goals_update_own on public.savings_goals
  for update using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists savings_goals_delete_own on public.savings_goals;
create policy savings_goals_delete_own on public.savings_goals
  for delete using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.savings_goals to authenticated;

comment on table public.savings_goals is
  'Tujuan tabungan pribadi; progres dibaca dari saldo wallet yang ditunjuk.';
comment on column public.savings_goals.account_id is
  'Wallet yang menyimpan uang tujuan ini. Satu wallet hanya boleh dipakai satu tujuan.';

-- Tanggal gajian: awal siklus anggaran. NULL/1 berarti bulan kalender.
-- Nullable supaya pengguna lama tidak perlu mengisi apa pun.
alter table public.profiles add column if not exists payday_day smallint;

alter table public.profiles
  drop constraint if exists profiles_payday_day_check;
alter table public.profiles
  add constraint profiles_payday_day_check
  check (payday_day is null or payday_day between 1 and 31);

grant update (payday_day) on public.profiles to authenticated;

comment on column public.profiles.payday_day is
  'Tanggal gajian (1-31) untuk siklus anggaran; NULL/1 = bulan kalender.';
