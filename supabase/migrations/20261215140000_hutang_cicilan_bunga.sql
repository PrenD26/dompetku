/* Hutang: cicilan, bunga, piutang tak tertagih (docs/peningkatan-kualitas.md, fase 4).

   Semua kolom opsional dan bawaannya netral, jadi hutang lama tetap utuh:
   - `installment_amount`, `installment_next`, `installment_day`: cicilan bulanan. `installment_next` = jatuh tempo cicilan
     berikutnya, `installment_day` = tanggal di bulan (29-31 dijepit ke akhir bulan pendek).
   - `interest_rate` (% per bulan), `interest_from` (awal hitung bulan penuh), `interest_booked` (bunga yang sudah
     dibukukan dan belum dibayar). `remaining` tetap sisa pokok.
   - `uncollectible`: piutang tak tertagih, tidak dihitung di kekayaan bersih; catatan dan riwayatnya tetap ada.

   Aman dijalankan ulang. Klien tetap jalan bila migrasi ini belum dijalankan: hutang biasa disimpan tanpa kolom baru,
   hanya cicilan, bunga, dan tanda tak tertagih yang ditolak dengan pesan "Jalankan migrasi terbaru dulu". */

alter table public.debts add column if not exists installment_amount bigint;
alter table public.debts add column if not exists installment_next date;
alter table public.debts add column if not exists installment_day smallint;
alter table public.debts add column if not exists interest_rate numeric(5,2);
alter table public.debts add column if not exists interest_from date;
alter table public.debts add column if not exists interest_booked bigint not null default 0;
alter table public.debts add column if not exists uncollectible boolean not null default false;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'debts_cicilan_valid') then
    alter table public.debts
      add constraint debts_cicilan_valid
      check (installment_amount is null or installment_amount > 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'debts_hari_cicilan_valid') then
    alter table public.debts
      add constraint debts_hari_cicilan_valid
      check (installment_day is null or installment_day between 1 and 31);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'debts_bunga_valid') then
    alter table public.debts
      add constraint debts_bunga_valid
      check ((interest_rate is null or interest_rate between 0 and 100) and interest_booked >= 0);
  end if;
end
$$;
