-- Catat dari notifikasi Android Chrome: token perangkat + kanal `web`.
--
-- Jalankan dengan `supabase db push` (atau tempel ke SQL Editor). Tidak
-- mengubah tabel lama kecuali satu CHECK di `chat_messages` supaya menerima
-- kanal `web`. Tabel baru hanya menyimpan HASH token (SHA-256, 64 hex), bukan
-- tokennya; token asli hidup di IndexedDB perangkat dan tidak pernah dikirim
-- ke server selain saat mencatat.

create table if not exists public.notification_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- SHA-256 hex dari token 32 byte yang dibuat perangkat. Unik supaya satu
  -- token hanya bisa menunjuk satu akun.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  label text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create index if not exists notification_devices_user_idx
  on public.notification_devices (user_id);

alter table public.notification_devices enable row level security;

drop policy if exists notification_devices_select_own on public.notification_devices;
create policy notification_devices_select_own on public.notification_devices
  for select using ((select auth.uid()) = user_id);

drop policy if exists notification_devices_insert_own on public.notification_devices;
create policy notification_devices_insert_own on public.notification_devices
  for insert with check ((select auth.uid()) = user_id);

-- Mencabut perangkat = menghapus barisnya. Tidak ada update dari klien, jadi
-- `revoked_at` hanya dipakai bila pencabutan dilakukan manual dari server.
drop policy if exists notification_devices_delete_own on public.notification_devices;
create policy notification_devices_delete_own on public.notification_devices
  for delete using ((select auth.uid()) = user_id);

grant select, insert, delete on public.notification_devices to authenticated;

-- Kanal `web` (notifikasi) memakai id perangkat sebagai `chat_id`. Nama
-- constraint bawaan Postgres untuk CHECK sebelumnya adalah
-- `chat_messages_channel_check`; drop-if-exists membuat migrasi ini aman
-- dijalankan ulang.
alter table public.chat_messages
  drop constraint if exists chat_messages_channel_check;

alter table public.chat_messages
  add constraint chat_messages_channel_check
  check (channel in ('telegram', 'whatsapp', 'web'));

comment on table public.notification_devices is
  'Perangkat yang boleh mencatat lewat notifikasi (token disimpan sebagai hash).';
comment on column public.notification_devices.token_hash is
  'SHA-256 hex dari token 32 byte di perangkat; token asli tidak disimpan server.';
comment on column public.chat_messages.channel is
  'telegram, whatsapp, atau web (notifikasi; chat_id = id perangkat).';
