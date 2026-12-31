-- Patungan (split bill): satu pengeluaran dibagi dengan teman.
--
-- Nominal transaksi asli diturunkan menjadi bagian sendiri, lalu tiap teman mendapat satu piutang beserta catatan
-- kas keluarnya (tanpa kategori, sama seperti piutang biasa). Saldo wallet tidak berubah, anggaran hanya menghitung
-- bagian sendiri. Semua langkah berjalan dalam SATU transaksi database. Aman dijalankan ulang.
alter table public.transactions
  add column if not exists patungan jsonb;

create or replace function public.patungan_buat(p_tx uuid, p_total bigint, p_bagian jsonb)
returns void
language plpgsql
set search_path = public
as $$
declare
  t public.transactions%rowtype;
  b jsonb;
  v_jumlah bigint;
  v_nama text;
  v_teman bigint := 0;
  v_judul text;
begin
  if jsonb_typeof(p_bagian) is distinct from 'array' or jsonb_array_length(p_bagian) not between 1 and 20 then
    raise exception 'Daftar teman tidak valid';
  end if;

  select * into t from public.transactions where id = p_tx and user_id = auth.uid() for update;
  if not found then raise exception 'Transaksi tidak ditemukan'; end if;
  if t.kind <> 'pengeluaran' or t.group_id is not null then raise exception 'Hanya pengeluaran yang bisa dipatungkan'; end if;
  if t.patungan is not null then raise exception 'Transaksi ini sudah dipatungkan'; end if;
  if t.amount <> p_total then raise exception 'Nominal sudah berubah. Buka lagi transaksinya.'; end if;
  if exists (select 1 from public.accounts where id = t.account_id and archived_at is not null) then
    raise exception 'Wallet sudah diarsipkan';
  end if;

  for b in select * from jsonb_array_elements(p_bagian) loop
    v_jumlah := (b->>'jumlah')::bigint;
    if v_jumlah is null or v_jumlah <= 0 or coalesce(trim(b->>'nama'), '') = '' then
      raise exception 'Nama dan nominal teman wajib diisi';
    end if;
    v_teman := v_teman + v_jumlah;
  end loop;
  if v_teman >= t.amount then raise exception 'Bagianmu harus lebih dari Rp 0'; end if;

  /* Uang yang keluar dari wallet totalnya tetap, jadi cek saldo dilewati (wallet hasil impor boleh minus). */
  perform set_config('dompetku.impor', '1', true);

  update public.transactions
     set amount = t.amount - v_teman,
         patungan = jsonb_build_object('total', t.amount, 'bagian', p_bagian),
         updated_at = now()
   where id = t.id;

  v_judul := coalesce(nullif(trim(t.note), ''), 'Patungan');
  for b in select * from jsonb_array_elements(p_bagian) loop
    v_jumlah := (b->>'jumlah')::bigint;
    v_nama := left(trim(b->>'nama'), 60);
    insert into public.debts
      (id, user_id, type, contact_name, amount, remaining, wallet_id, affects_cashflow, description, status)
    values
      ((b->>'debt_id')::uuid, auth.uid(), 'piutang', v_nama, v_jumlah, v_jumlah, t.account_id, true,
       left('Patungan: ' || v_judul, 120), 'active');
    insert into public.transactions
      (user_id, kind, account_id, amount, note, occurred_on, occurred_time)
    values
      (auth.uid(), 'pengeluaran', t.account_id, v_jumlah, left('Piutang ke ' || v_nama || ' - Patungan: ' || v_judul, 120),
       t.occurred_on, t.occurred_time);
  end loop;

  perform set_config('dompetku.impor', '', true);
end $$;

revoke all on function public.patungan_buat(uuid, bigint, jsonb) from public, anon;
grant execute on function public.patungan_buat(uuid, bigint, jsonb) to authenticated;
