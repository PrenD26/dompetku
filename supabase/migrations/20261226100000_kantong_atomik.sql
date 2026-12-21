/* Kantong atomik (docs/kantong.md, fase 6).

   Dua operasi kantong dulu berupa beberapa panggilan terpisah dari klien, jadi bisa berhenti di tengah:
   - `buat_kantong`: membuat wallet kantong + memindahkan sebagian saldo induk (transfer) dalam SATU transaksi
     database. Saldo induk kurang, induk diarsipkan, atau aturan induk dilanggar = semuanya batal, tidak ada
     kantong kosong yang tertinggal.
   - `ganti_nama_induk`: mengganti nama induk + semua kantong yang awalan namanya ikut berubah, sekaligus.

   Keduanya berjalan sebagai pemanggil (bukan security definer): RLS dan trigger yang ada (`check_balance`,
   `accounts_cek_induk`, ...) tetap berlaku. Klien memakai jalur lama bila fungsi ini belum ada.
   Aman dijalankan ulang. */

create or replace function public.buat_kantong(
  p_induk uuid,
  p_name text,
  p_move bigint default 0,
  p_note text default null,
  p_on date default null,
  p_time time without time zone default null
)
returns uuid
language plpgsql
set search_path to ''
as $$
declare
  w record;
  nid uuid;
  n text := btrim(coalesce(p_name, ''));
begin
  select * into w from public.accounts where id = p_induk and user_id = auth.uid();
  if w.id is null then raise exception 'Wallet induk tidak ditemukan'; end if;
  if w.archived_at is not null then raise exception 'Wallet induk sudah diarsipkan'; end if;
  if n = '' then raise exception 'Nama kantong wajib diisi'; end if;
  if coalesce(p_move, 0) < 0 then raise exception 'Jumlah yang dipindahkan tidak boleh minus'; end if;

  insert into public.accounts (name, kind, opening_balance, induk_id)
  values (n, w.kind, 0, p_induk)
  returning id into nid;

  if coalesce(p_move, 0) > 0 then
    insert into public.transactions (account_id, to_account_id, kind, amount, note, occurred_on, occurred_time)
    values (p_induk, nid, 'transfer', p_move, coalesce(nullif(btrim(p_note), ''), 'Pindah ke kantong'),
            coalesce(p_on, current_date), p_time);
  end if;
  return nid;
end
$$;

/* `p_kantong` = [{ "id": uuid, "name": text }, ...]: kantong milik induk ini yang namanya ikut diganti. */
create or replace function public.ganti_nama_induk(
  p_id uuid,
  p_name text,
  p_kantong jsonb default '[]'::jsonb
)
returns void
language plpgsql
set search_path to ''
as $$
declare
  k jsonb;
  n integer;
  nm text;
begin
  if btrim(coalesce(p_name, '')) = '' then raise exception 'Nama wajib diisi'; end if;
  update public.accounts set name = btrim(p_name) where id = p_id and user_id = auth.uid();
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Wallet tidak ditemukan'; end if;

  for k in select * from jsonb_array_elements(coalesce(p_kantong, '[]'::jsonb)) loop
    nm := btrim(coalesce(k ->> 'name', ''));
    if nm = '' then raise exception 'Nama kantong wajib diisi'; end if;
    update public.accounts set name = nm
     where id = (k ->> 'id')::uuid and induk_id = p_id and user_id = auth.uid();
    get diagnostics n = row_count;
    if n = 0 then raise exception 'Kantong tidak ditemukan'; end if;
  end loop;
end
$$;

revoke all on function public.buat_kantong(uuid, text, bigint, text, date, time without time zone) from public, anon;
revoke all on function public.ganti_nama_induk(uuid, text, jsonb) from public, anon;
grant execute on function public.buat_kantong(uuid, text, bigint, text, date, time without time zone) to authenticated;
grant execute on function public.ganti_nama_induk(uuid, text, jsonb) to authenticated;
