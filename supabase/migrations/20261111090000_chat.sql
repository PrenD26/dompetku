-- Catat lewat chat: tautan akun, token sekali pakai, dan audit pesan.
--
-- Jalankan dengan `supabase db push` (atau tempel ke SQL Editor). Semua tabel
-- baru; tidak mengubah tabel yang sudah ada. Bot menulis dengan service role
-- (melewati RLS), sedangkan aplikasi hanya melihat dan menghapus miliknya
-- sendiri. Rahasia service role tidak pernah ada di klien.

create table if not exists public.chat_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  channel text not null check (channel in ('telegram', 'whatsapp')),
  external_id text not null,           -- chat id Telegram / nomor WhatsApp
  verified_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (channel, external_id)
);

create index if not exists chat_links_user_idx on public.chat_links (user_id);

-- Token dibuat aplikasi (8 karakter, lihat _shared/chat/token.js), hanya
-- berlaku 10 menit dan sekali pakai. Disimpan plaintext karena umurnya pendek
-- dan tidak bisa dipakai tanpa chat yang sesuai; bukan pengganti kata sandi.
create table if not exists public.chat_link_tokens (
  token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  channel text not null check (channel in ('telegram', 'whatsapp')),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists chat_link_tokens_user_idx on public.chat_link_tokens (user_id);
create index if not exists chat_link_tokens_expiry_idx on public.chat_link_tokens (expires_at);

-- Audit + kunci idempotensi. Unik (channel, chat_id, message_id) membuat
-- webhook yang dikirim ulang tidak mencatat transaksi dua kali. `chat_id` ikut
-- karena id pesan Telegram hanya unik di dalam satu chat. Pesan mentah
-- disimpan sebelum diproses supaya kegagalan bisa diputar ulang. Retensi yang
-- disarankan: 90 hari (pesan berisi kebiasaan keuangan).
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('telegram', 'whatsapp')),
  message_id text not null,
  chat_id text not null,
  from_id text,
  user_id uuid references auth.users(id) on delete set null,
  raw_text text,
  parsed jsonb,
  tx_id uuid references public.transactions(id) on delete set null,
  reply text,
  status text not null default 'received',
  created_at timestamptz not null default now(),
  unique (channel, chat_id, message_id)
);

create index if not exists chat_messages_user_idx on public.chat_messages (user_id, created_at desc);
create index if not exists chat_messages_chat_idx on public.chat_messages (channel, chat_id, created_at desc);

alter table public.chat_links enable row level security;
alter table public.chat_link_tokens enable row level security;
alter table public.chat_messages enable row level security;

drop policy if exists chat_links_select_own on public.chat_links;
create policy chat_links_select_own on public.chat_links
  for select using ((select auth.uid()) = user_id);

drop policy if exists chat_links_insert_own on public.chat_links;
create policy chat_links_insert_own on public.chat_links
  for insert with check ((select auth.uid()) = user_id);

drop policy if exists chat_links_delete_own on public.chat_links;
create policy chat_links_delete_own on public.chat_links
  for delete using ((select auth.uid()) = user_id);

drop policy if exists chat_link_tokens_select_own on public.chat_link_tokens;
create policy chat_link_tokens_select_own on public.chat_link_tokens
  for select using ((select auth.uid()) = user_id);

drop policy if exists chat_link_tokens_insert_own on public.chat_link_tokens;
create policy chat_link_tokens_insert_own on public.chat_link_tokens
  for insert with check ((select auth.uid()) = user_id);

drop policy if exists chat_link_tokens_delete_own on public.chat_link_tokens;
create policy chat_link_tokens_delete_own on public.chat_link_tokens
  for delete using ((select auth.uid()) = user_id);

-- Riwayat pesan hanya dibaca pemiliknya; tidak ada insert/update dari klien.
drop policy if exists chat_messages_select_own on public.chat_messages;
create policy chat_messages_select_own on public.chat_messages
  for select using ((select auth.uid()) = user_id);

grant select, insert, delete on public.chat_links to authenticated;
grant select, insert, delete on public.chat_link_tokens to authenticated;
grant select on public.chat_messages to authenticated;

comment on table public.chat_links is 'Tautan chat (Telegram/WhatsApp) ke satu akun Avara.';
comment on table public.chat_link_tokens is 'Token sekali pakai untuk menautkan chat; dibuat klien, divalidasi bot.';
comment on table public.chat_messages is 'Audit pesan chat mentah + kunci idempotensi (channel, message_id).';
