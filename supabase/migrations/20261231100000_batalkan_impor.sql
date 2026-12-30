/* Batalkan impor statement.

   Satu kali impor = satu baris `statement_imports` + barisnya di `statement_lines`. Baris berstatus `imported`
   menunjuk transaksi yang dibuat impor itu (`tx_id`), jadi semuanya bisa dihapus sekaligus.

   - `saldo_awal_lama` (jsonb, opsional) = [{ "id": <wallet>, "nilai": <saldo awal sebelum impor> }]. Diisi klien
     SESUDAH impor berhasil, diam-diam; impor tanpa kolom ini tetap bisa dibatalkan, hanya saldo awalnya tidak
     dikembalikan (hasilnya `saldo_dikembalikan` = 0).
   - `batalkan_impor(p_import)` menghapus transaksi baru dari impor itu, mengembalikan saldo awal, lalu menghapus
     riwayat impornya (baris `statement_lines` ikut terhapus). Semuanya satu transaksi database.
   - Tidak disentuh: transaksi lama yang dicocokkan (`matched`), transfer lama yang digabung (`transfer`), dan
     wallet yang dibuat otomatis oleh impor. Jumlah transfer lama dilaporkan di `transfer_lama`.

   Berjalan sebagai pemanggil (security invoker): RLS tetap berlaku. */

alter table public.statement_imports
  add column if not exists saldo_awal_lama jsonb;

create or replace function public.batalkan_impor(p_import uuid)
returns jsonb
language plpgsql
set search_path to ''
as $$
declare
  uid uuid := auth.uid();
  imp public.statement_imports%rowtype;
  v_ids uuid[];
  v_hapus integer := 0;
  v_saldo integer := 0;
  v_transfer integer := 0;
  w jsonb;
begin
  if uid is null then raise exception 'Tidak diizinkan'; end if;

  select * into imp from public.statement_imports where id = p_import and user_id = uid;
  if not found then raise exception 'Impor tidak ditemukan'; end if;

  /* Penghapusan impor tidak boleh ditolak pemeriksa saldo minus. */
  perform set_config('dompetku.impor', '1', true);

  select coalesce(array_agg(distinct tx_id), '{}') into v_ids
    from public.statement_lines
   where import_id = p_import and status = 'imported' and tx_id is not null;

  select count(distinct tx_id) into v_transfer
    from public.statement_lines
   where import_id = p_import and status = 'transfer' and tx_id is not null;

  delete from public.transactions where id = any(v_ids) and user_id = uid;
  get diagnostics v_hapus = row_count;

  if jsonb_typeof(imp.saldo_awal_lama) = 'array' then
    for w in select * from jsonb_array_elements(imp.saldo_awal_lama) loop
      update public.accounts
         set opening_balance = coalesce((w->>'nilai')::bigint, 0)
       where id = (w->>'id')::uuid and user_id = uid;
      if found then v_saldo := v_saldo + 1; end if;
    end loop;
  end if;

  delete from public.statement_imports where id = p_import and user_id = uid;

  return jsonb_build_object('dihapus', v_hapus, 'saldo_dikembalikan', v_saldo, 'transfer_lama', v_transfer);
end $$;

revoke all on function public.batalkan_impor(uuid) from public, anon;
grant execute on function public.batalkan_impor(uuid) to authenticated;
