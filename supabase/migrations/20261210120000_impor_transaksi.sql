/* Impor e-statement tidak boleh ditolak "Saldo tidak mencukupi".

   Aturan "saldo wallet tidak boleh minus" melindungi catatan harian: orang tidak
   bisa mencatat belanja yang lebih besar dari uangnya. Impor berbeda. Barisnya
   adalah riwayat bank yang sudah terjadi, dan saldo awal wallet baru disesuaikan
   SESUDAH semua baris masuk. Wallet bersaldo 0 (mis. wallet baru) pasti ditolak
   di baris pengeluaran pertama, sehingga impor gagal "setelah 0 transaksi".

   Perbaikannya dua bagian:

   1. Fungsi trigger pemeriksa saldo wallet diberi pintu `dompetku.impor`. Fungsi
      itu dibuat langsung di database (tidak ada di folder migrasi), jadi namanya
      dicari: fungsi plpgsql yang dipakai trigger di `transactions`/`accounts` dan
      memuat pesan "tidak mencukupi". Baris pengecualian disisipkan tepat setelah
      `begin` pertama; isi pemeriksaannya tidak diubah. Bila dijalankan ulang,
      fungsi yang sudah punya pintu itu dilewati.

   2. `impor_transaksi` menyimpan seluruh impor dalam SATU transaksi database:
      baris baru, transaksi lama yang diubah menjadi transfer, lalu saldo awal
      wallet. Gagal di mana pun = tidak ada yang tersimpan, jadi tidak ada lagi
      impor yang berhenti di tengah. Fungsi ini security invoker: RLS tetap
      berlaku, pengguna hanya bisa menulis datanya sendiri.

   `dompetku.impor` di-set dengan is_local = true, jadi hanya berlaku sampai akhir
   transaksi `impor_transaksi`, tidak bocor ke permintaan lain. */

do $patch$
declare
  f record;
  def text;
  patched text;
  guard constant text :=
    E'begin\n  /* Impor e-statement (impor_transaksi) boleh membuat saldo sempat atau tetap minus. */\n'
    || E'  if coalesce(current_setting(''dompetku.impor'', true), '''') = ''1'' then\n'
    || E'    if tg_op = ''DELETE'' then return old; end if;\n'
    || E'    return new;\n'
    || E'  end if;\n';
  n int := 0;
begin
  for f in
    select distinct p.oid, p.proname
      from pg_trigger t
      join pg_proc p on p.oid = t.tgfoid
      join pg_language l on l.oid = p.prolang and l.lanname = 'plpgsql'
     where not t.tgisinternal
       and t.tgrelid in ('public.transactions'::regclass, 'public.accounts'::regclass)
       and p.prosrc ilike '%tidak mencukupi%'
  loop
    def := pg_get_functiondef(f.oid);
    if def ilike '%dompetku.impor%' then
      raise notice 'impor_transaksi: % sudah punya pengecualian impor', f.proname;
      continue;
    end if;
    /* Tanpa flag 'g': hanya `begin` pertama (awal badan fungsi) yang diganti. */
    patched := regexp_replace(def, '\mbegin\M', guard, 'i');
    if patched = def then
      raise warning 'impor_transaksi: % tidak punya "begin", dilewati', f.proname;
      continue;
    end if;
    execute patched;
    n := n + 1;
    raise notice 'impor_transaksi: pengecualian impor ditambahkan ke %', f.proname;
  end loop;
  if n = 0 then
    raise notice 'impor_transaksi: tidak ada pemeriksa saldo baru yang perlu diubah';
  end if;
end
$patch$;

create or replace function public.impor_transaksi(
  p_rows jsonb,
  p_pairs jsonb default '[]'::jsonb,
  p_account uuid default null,
  p_opening numeric default null
)
returns integer
language plpgsql
security invoker
set search_path to ''
as $function$
declare
  inserted int := 0;
  pair record;
begin
  if auth.uid() is null then raise exception 'Tidak diizinkan'; end if;
  perform set_config('dompetku.impor', '1', true);

  /* Tipe kolom diambil dari tabelnya sendiri (jenis, nominal, tanggal), jadi tidak
     ada cast manual. user_id tidak dikirim: nilai bawaannya (pemilik sesi) dipakai. */
  insert into public.transactions (id, kind, account_id, to_account_id, category_id, amount, note, occurred_on)
  select r.id, r.kind, r.account_id, r.to_account_id, r.category_id, r.amount, r.note, r.occurred_on
    from jsonb_populate_recordset(null::public.transactions, coalesce(p_rows, '[]'::jsonb)) r;
  get diagnostics inserted = row_count;

  /* Transaksi lama yang ternyata pasangan transfer dari berkas. */
  for pair in
    select r.id, r.account_id, r.to_account_id
      from jsonb_populate_recordset(null::public.transactions, coalesce(p_pairs, '[]'::jsonb)) r
  loop
    update public.transactions
       set kind = 'transfer', account_id = pair.account_id, to_account_id = pair.to_account_id
     where id = pair.id;
    if not found then raise exception 'Transaksi lama untuk transfer tidak ditemukan'; end if;
  end loop;

  /* Saldo awal paling akhir, masih di dalam transaksi yang sama. */
  if p_account is not null and p_opening is not null then
    update public.accounts set opening_balance = round(p_opening) where id = p_account;
    if not found then raise exception 'Wallet tujuan tidak ditemukan'; end if;
  end if;

  return inserted;
end
$function$;

revoke all on function public.impor_transaksi(jsonb, jsonb, uuid, numeric) from public, anon;
grant execute on function public.impor_transaksi(jsonb, jsonb, uuid, numeric) to authenticated;

comment on function public.impor_transaksi(jsonb, jsonb, uuid, numeric) is
  'Simpan impor e-statement dalam satu transaksi; pemeriksa saldo wallet tidak menolak impor.';
