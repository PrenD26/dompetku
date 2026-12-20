-- Tujuan tabungan berbasis alokasi.
--
-- Jalankan dengan `supabase db push` (atau tempel ke SQL Editor) SEBELUM
-- memasang versi aplikasi yang memakai tabel ini.
--
-- Sebelumnya satu tujuan = satu wallet dan progresnya seluruh saldo wallet itu.
-- Sekarang uang untuk sebuah tujuan adalah jumlah alokasinya: setiap setoran
-- atau penarikan tercatat di `savings_goal_entries` (positif = disisihkan,
-- negatif = dilepas). Alokasi hanyalah label di atas saldo wallet; tidak ada
-- transaksi dan tidak mengubah Total Saldo, jadi tidak ada hitungan ganda.
-- Satu wallet boleh dipakai banyak tujuan, dan satu tujuan boleh memakai
-- beberapa wallet.
--
-- Tujuan lama (`account_id` terisi) tetap valid: aplikasi membacanya sebagai
-- "seluruh saldo wallet" sampai pengguna mengubahnya ke alokasi. Penambahan
-- murni, tidak ada data yang diubah atau dihapus.

alter table public.savings_goals alter column account_id drop not null;

-- Aturan lama: satu wallet hanya untuk satu tujuan. Hanya berlaku untuk
-- tujuan lama yang masih memakai wallet; tujuan alokasi tidak punya wallet.
alter table public.savings_goals
  drop constraint if exists savings_goals_user_id_account_id_key;
create unique index if not exists savings_goals_wallet_uniq
  on public.savings_goals (user_id, account_id)
  where account_id is not null;

create table if not exists public.savings_goal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null references public.savings_goals(id) on delete cascade,
  -- Wallet sumber dana. NULL bila walletnya sudah dihapus.
  account_id uuid references public.accounts(id) on delete set null,
  amount numeric not null check (amount <> 0),
  entry_date date not null default current_date,
  note text check (note is null or length(note) <= 120),
  created_at timestamptz not null default now()
);

create index if not exists savings_goal_entries_goal_idx
  on public.savings_goal_entries (goal_id, entry_date desc);
create index if not exists savings_goal_entries_user_account_idx
  on public.savings_goal_entries (user_id, account_id);

alter table public.savings_goal_entries enable row level security;

drop policy if exists savings_goal_entries_select_own on public.savings_goal_entries;
create policy savings_goal_entries_select_own on public.savings_goal_entries
  for select using ((select auth.uid()) = user_id);

-- Tujuan dan wallet yang dirujuk harus milik pengguna yang sama.
drop policy if exists savings_goal_entries_insert_own on public.savings_goal_entries;
create policy savings_goal_entries_insert_own on public.savings_goal_entries
  for insert with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.savings_goals g
      where g.id = goal_id and g.user_id = (select auth.uid())
    )
    and (
      account_id is null
      or exists (
        select 1 from public.accounts a
        where a.id = account_id and a.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists savings_goal_entries_delete_own on public.savings_goal_entries;
create policy savings_goal_entries_delete_own on public.savings_goal_entries
  for delete using ((select auth.uid()) = user_id);

-- Catatan setoran tidak diubah setelah dibuat (koreksi = tarik atau hapus),
-- jadi tidak ada kebijakan update.
grant select, insert, delete on public.savings_goal_entries to authenticated;

comment on table public.savings_goal_entries is
  'Alokasi dana ke tujuan tabungan: positif = disisihkan, negatif = dilepas. Progres tujuan = jumlahnya.';
comment on column public.savings_goal_entries.account_id is
  'Wallet sumber dana alokasi; NULL bila wallet sudah dihapus.';
comment on column public.savings_goals.account_id is
  'Hanya untuk tujuan lama: progres = seluruh saldo wallet ini. NULL = tujuan berbasis alokasi.';
