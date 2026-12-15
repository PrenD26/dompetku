/* Jadwal berulang multi-frekuensi (docs/peningkatan-kualitas.md, fase 3).

   - `freq`: mingguan, dua_mingguan, bulanan, kuartalan, tahunan. Bawaan bulanan, jadi semua jadwal lama tetap utuh.
   - `interval`: kelipatan (tiap 2 bulan = freq bulanan, interval 2). Bawaan 1.
   - `recurring_next(...)`: jatuh tempo SESUDAH tanggal tertentu menurut frekuensi. Mingguan dan dua mingguan maju per hari;
     bulanan, kuartalan, tahunan maju per bulan dan jatuh di `day_of_month` (tanggal 29-31 dijepit ke akhir bulan yang
     lebih pendek, lalu kembali ke tanggal itu di bulan yang cukup panjang). Sama dengan `nextDate` di
     src/lib/finance/recurring.js; keduanya harus berubah bersama.

   Aman dijalankan ulang. Klien tetap jalan bila migrasi ini belum dijalankan: jadwal bulanan disimpan tanpa kolom baru;
   hanya menyimpan frekuensi lain yang ditolak dengan pesan "Jalankan migrasi terbaru dulu". */

alter table public.recurring add column if not exists freq text not null default 'bulanan';
alter table public.recurring add column if not exists "interval" smallint not null default 1;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'recurring_freq_valid') then
    alter table public.recurring
      add constraint recurring_freq_valid
      check (freq in ('mingguan', 'dua_mingguan', 'bulanan', 'kuartalan', 'tahunan'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'recurring_interval_rentang') then
    alter table public.recurring
      add constraint recurring_interval_rentang check ("interval" between 1 and 12);
  end if;
end
$$;

create or replace function public.recurring_next(p_due date, p_freq text, p_interval integer, p_day integer)
returns date
language plpgsql
immutable
set search_path = public
as $$
declare
  n integer := greatest(coalesce(p_interval, 1), 1);
  months integer;
  first_of date;
  last_day integer;
begin
  case coalesce(p_freq, 'bulanan')
    when 'mingguan' then return p_due + 7 * n;
    when 'dua_mingguan' then return p_due + 14 * n;
    when 'kuartalan' then months := 3 * n;
    when 'tahunan' then months := 12 * n;
    else months := n;
  end case;
  first_of := (date_trunc('month', p_due) + make_interval(months => months))::date;
  last_day := extract(day from (first_of + interval '1 month' - interval '1 day'))::integer;
  return first_of + (least(coalesce(p_day, extract(day from p_due)::integer), last_day) - 1);
end
$$;
