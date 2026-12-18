/* Jadwal berulang otomatis mengikuti frekuensinya (docs/peningkatan-kualitas.md, fase 3 yang belum sampai ke server).

   Masalah: `process_recurring` (tugas harian di server) selalu memajukan `next_due` ke bulan berikutnya
   lewat `recurring_occurrence`, tidak peduli `freq` dan `interval`. Jadwal otomatis mingguan atau dua mingguan
   hanya tercatat sebulan sekali, dan jadwal kuartalan atau tahunan tercatat tiap bulan.

   Perbaikan: pakai `recurring_next(next_due, freq, interval, day_of_month)` yang sudah ada. Untuk jadwal bulanan
   biasa (freq bulanan, interval 1, semua jadwal lama) hasilnya sama dengan sebelumnya. Bagian lain fungsi tidak
   berubah. Jadwal yang sudah telanjur bergeser sebelum migrasi ini tidak diubah; atur ulang tanggal jatuh tempo
   lewat form jadwal bila perlu. Aman dijalankan berulang. */

create or replace function public.process_recurring()
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare r record; k int; today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  update public.recurring set last_error = null where mode = 'otomatis' and active;
  for k in 1..12 loop
    for r in
      select * from public.recurring
       where active and mode = 'otomatis' and next_due <= today and last_error is null
       order by next_due
    loop
      begin
        insert into public.transactions (user_id, kind, account_id, category_id, amount, note, occurred_on)
        values (r.user_id, r.kind, r.account_id, r.category_id, r.amount, r.note, r.next_due);
        update public.recurring
           set next_due = public.recurring_next(r.next_due, r.freq, r."interval", r.day_of_month)
         where id = r.id;
      exception when others then
        update public.recurring set last_error = sqlerrm where id = r.id;
      end;
    end loop;
  end loop;
end $function$;

/* Tugas terjadwal: tetap tertutup untuk peran API. */
revoke all on function public.process_recurring() from public, anon, authenticated;
