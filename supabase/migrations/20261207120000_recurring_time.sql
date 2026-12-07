-- Jam pada konfirmasi transaksi berulang.
--
-- `confirm_recurring` dulu hanya menerima tanggal. Parameter baru `p_time`
-- diberi nilai bawaan NULL supaya versi aplikasi lama yang masih memanggil
-- empat parameter tetap jalan. Transaksi lama tetap tanpa jam.
--
-- Fungsi lama harus di-drop lebih dulu: `create or replace` dengan jumlah
-- parameter berbeda akan meninggalkan dua versi dan panggilan empat parameter
-- jadi ambigu.
begin;

drop function if exists public.confirm_recurring(uuid, bigint, date, text);

create function public.confirm_recurring(
  p_id uuid,
  p_amount bigint,
  p_date date,
  p_note text,
  p_time time default null
)
returns void
language plpgsql
set search_path to ''
as $function$
declare r public.recurring;
begin
  select * into r from public.recurring where id = p_id and user_id = auth.uid();
  if r.id is null then raise exception 'Jadwal tidak ditemukan'; end if;
  insert into public.transactions (kind, account_id, category_id, amount, note, occurred_on, occurred_time)
  values (r.kind, r.account_id, r.category_id, p_amount, nullif(trim(p_note), ''), p_date, p_time);
  update public.recurring
     set next_due = public.recurring_occurrence(
           (date_trunc('month', r.next_due) + interval '1 month')::date, r.day_of_month),
         last_error = null
   where id = p_id;
end $function$;

commit;
