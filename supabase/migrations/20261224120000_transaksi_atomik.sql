/* Transaksi atomik (lanjutan docs/peningkatan-kualitas.md, fase 6).

   Dulu beberapa operasi transaksi dijalankan klien sebagai langkah terpisah, dan kegagalan di tengah meninggalkan data
   setengah jadi:
   - hapus dan ubah kategori massal dikirim per 50 baris, jadi bila potongan kedua gagal sebagian sudah terhapus;
   - Urungkan hapus massal menyisipkan ulang per potongan;
   - transfer dan biaya adminnya disimpan sebagai dua permintaan, jadi biaya bisa gagal sementara transfer sudah ada.

   Keempat fungsi di bawah menjalankan semua langkahnya dalam SATU transaksi database, mengikuti pola `hutang_atomik`:

   - `tx_bulk_delete(p_ids)`          : hapus semua id, atau tidak satu pun.
   - `tx_bulk_restore(p_rows)`        : sisipkan ulang baris yang dihapus (Urungkan), berurutan menurut created_at.
   - `tx_set_category(p_rows)`        : set kategori per baris, [{ "id": …, "category_id": … | null }].
   - `transfer_with_fee(p_transfer, p_fee)` : transfer + pengeluaran "Biaya admin" (kategori dicari atau dibuat di server,
                                          jadi tetap benar saat transfer diantre offline).

   Fungsi berjalan sebagai pemanggil (security invoker), jadi RLS dan trigger saldo tetap berlaku; `user_id` baris yang
   disisipkan dipaksa sama dengan `auth.uid()`. Memakai `_insert_json` dari migrasi `hutang_atomik`.
   Id transfer dibuat klien, jadi mengirim ulang operasi yang sebenarnya sudah berhasil berakhir 23505 (klien menganggapnya
   terkirim). Aman dijalankan ulang. Klien mundur ke cara berurutan lama bila fungsi ini belum ada. */

create or replace function public.tx_bulk_delete(p_ids uuid[])
returns integer
language plpgsql
set search_path = public
as $$
declare
  n integer;
begin
  delete from public.transactions where id = any(p_ids);
  get diagnostics n = row_count;
  return n;
end;
$$;

create or replace function public.tx_bulk_restore(p_rows jsonb)
returns integer
language plpgsql
set search_path = public
as $$
declare
  r jsonb;
  n integer := 0;
begin
  for r in
    select x from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) x order by x->>'created_at' nulls last
  loop
    perform public._insert_json('public.transactions'::regclass, r || jsonb_build_object('user_id', auth.uid()));
    n := n + 1;
  end loop;
  return n;
end;
$$;

create or replace function public.tx_set_category(p_rows jsonb)
returns integer
language plpgsql
set search_path = public
as $$
declare
  n integer;
begin
  update public.transactions t
     set category_id = x.category_id,
         updated_at = now()
    from jsonb_to_recordset(coalesce(p_rows, '[]'::jsonb)) as x(id uuid, category_id uuid)
   where t.id = x.id;
  get diagnostics n = row_count;
  return n;
end;
$$;

create or replace function public.transfer_with_fee(p_transfer jsonb, p_fee numeric default 0)
returns void
language plpgsql
set search_path = public
as $$
declare
  tid uuid := (p_transfer ->> 'id')::uuid;
  cat uuid;
begin
  if tid is null then raise exception 'Transfer tanpa id' using errcode = '22023'; end if;
  perform public._insert_json('public.transactions'::regclass, p_transfer || jsonb_build_object('user_id', auth.uid()));
  if coalesce(p_fee, 0) > 0 then
    select id into cat from public.categories
     where kind = 'pengeluaran' and name ilike 'Biaya admin' limit 1;
    if cat is null then
      insert into public.categories (kind, name) values ('pengeluaran', 'Biaya admin') returning id into cat;
    end if;
    perform public._insert_json('public.transactions'::regclass, jsonb_build_object(
      'id', gen_random_uuid(),
      'user_id', auth.uid(),
      'kind', 'pengeluaran',
      'account_id', p_transfer ->> 'account_id',
      'to_account_id', null,
      'category_id', cat,
      'amount', p_fee,
      'note', 'Biaya admin transfer',
      'occurred_on', p_transfer ->> 'occurred_on',
      'occurred_time', p_transfer ->> 'occurred_time',
      'fee_of', tid
    ));
  end if;
end;
$$;

revoke execute on function public.tx_bulk_delete(uuid[]) from public, anon;
revoke execute on function public.tx_bulk_restore(jsonb) from public, anon;
revoke execute on function public.tx_set_category(jsonb) from public, anon;
revoke execute on function public.transfer_with_fee(jsonb, numeric) from public, anon;
grant execute on function public.tx_bulk_delete(uuid[]) to authenticated;
grant execute on function public.tx_bulk_restore(jsonb) to authenticated;
grant execute on function public.tx_set_category(jsonb) to authenticated;
grant execute on function public.transfer_with_fee(jsonb, numeric) to authenticated;
