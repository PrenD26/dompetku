-- Kanal catat lewat Telegram/WhatsApp dan notifikasi sudah dihapus dari aplikasi (2.0.8).
-- Migrasi ini membuang tabel pendukungnya. Isinya (tautan chat, pesan mentah, token perangkat) ikut hilang.
drop table if exists public.chat_messages cascade;
drop table if exists public.chat_link_tokens cascade;
drop table if exists public.chat_links cascade;
drop table if exists public.notification_devices cascade;
