-- Tampilan dan catatan tujuan tabungan: ikon, warna, catatan.
--
-- Jalankan dengan `supabase db push` (atau tempel ke SQL Editor) SEBELUM
-- memasang versi aplikasi yang menyimpan kolom ini. Penambahan murni: tiga
-- kolom nullable, jadi tujuan lama tetap valid (aplikasi memakai tampilan
-- bawaan bila icon/color kosong). Hak akses tabel sudah mencakup kolom baru.

alter table public.savings_goals
  add column if not exists icon text,
  add column if not exists color text,
  add column if not exists note text;

alter table public.savings_goals drop constraint if exists savings_goals_icon_check;
alter table public.savings_goals
  add constraint savings_goals_icon_check
  check (icon is null or length(icon) between 1 and 40);

alter table public.savings_goals drop constraint if exists savings_goals_color_check;
alter table public.savings_goals
  add constraint savings_goals_color_check
  check (color is null or color in ('blue', 'green', 'purple', 'orange', 'red', 'teal'));

alter table public.savings_goals drop constraint if exists savings_goals_note_check;
alter table public.savings_goals
  add constraint savings_goals_note_check
  check (note is null or length(note) <= 200);

comment on column public.savings_goals.icon is 'Kunci ikon tujuan (lihat src/lib/goalLook.js); NULL = bawaan.';
comment on column public.savings_goals.color is 'Kunci warna tujuan; NULL = bawaan.';
comment on column public.savings_goals.note is 'Catatan bebas, maks 200 karakter.';
