/* Pemulihan cadangan versi 4: buku tabungan bersama di server selalu menang.

   Grup, anggota, dan catatan grup tidak ada di berkas cadangan dan tidak diubah. Karena itu catatan wallet yang
   terhubung ke grup juga tidak boleh diputar balik (uang bisa jadi dobel atau hilang):
   - grup yang masih ada dan pernah diikuti: catatan wallet terkait dipertahankan dari data sekarang, versi di
     berkas diabaikan;
   - grup lain (sudah dihapus, atau pulih ke akun lain): catatan dari berkas masuk sebagai riwayat biasa.
   Jalankan di Supabase SEBELUM aplikasi versi baru dipakai memulihkan. Aman dijalankan ulang. */

/* Keanggotaan milik sendiri, termasuk grup yang sudah ditinggalkan (tidak terlihat lewat RLS). */
create or replace function public._grup_saya()
returns table (group_id uuid, payout_account_id uuid)
language sql
stable
security definer
set search_path to ''
as $$
  select m.group_id, m.payout_account_id
    from public.group_members m
    join public.groups g on g.id = m.group_id
   where m.user_id = auth.uid();
$$;

/* Wallet pencairan ikut terkosongkan saat wallet dihapus lalu diisi ulang: pasang kembali. */
create or replace function public._pasang_wallet_cair(p_group uuid, p_account uuid)
returns void
language sql
security definer
set search_path to ''
as $$
  update public.group_members m set payout_account_id = p_account
   where m.group_id = p_group and m.user_id = auth.uid()
     and exists (select 1 from public.accounts a where a.id = p_account and a.user_id = auth.uid());
$$;

create or replace function public.restore_backup_v4(p jsonb)
returns jsonb
language plpgsql
set search_path to ''
as $$
declare
  uid uuid := auth.uid();
  d jsonb := p->'data';
  grup text[];
  cair jsonb;
  tetap jsonb;
  ids text[];
  buang text[];
  berkas jsonb;
  tambahan jsonb;
  minus int;
begin
  if uid is null then raise exception 'Tidak diizinkan'; end if;
  if jsonb_typeof(d->'accounts') is distinct from 'array' or jsonb_typeof(d->'transactions') is distinct from 'array' then
    raise exception 'Berkas cadangan tidak valid';
  end if;

  select coalesce(array_agg(g.group_id::text), '{}'),
         coalesce(jsonb_agg(to_jsonb(g)) filter (where g.payout_account_id is not null), '[]'::jsonb)
    into grup, cair
    from public._grup_saya() g;

  /* 1. Catatan wallet terkait grup yang ada sekarang, beserta biaya adminnya. */
  with recursive k as (
    select t.id from public.transactions t
     where t.user_id = uid
       and (t.group_id::text = any(grup)
            or exists (select 1 from public.group_transactions gt where gt.ref_tx = t.id))
    union
    select t.id from public.transactions t join k on t.fee_of = k.id where t.user_id = uid
  )
  select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb), coalesce(array_agg(t.id::text), '{}')
    into tetap, ids
    from public.transactions t where t.id in (select id from k);

  /* Kategori yang tidak akan ada sesudah pemulihan dikosongkan. */
  select coalesce(jsonb_agg(
           case when x->>'category_id' is not null
                 and not exists (select 1 from jsonb_array_elements(coalesce(d->'categories', '[]'::jsonb)) c
                                  where c->>'id' = x->>'category_id')
                 and not exists (select 1 from public.categories c
                                  where c.id::text = x->>'category_id' and c.user_id is null)
                then x || '{"category_id": null}'::jsonb else x end), '[]'::jsonb)
    into tetap
    from jsonb_array_elements(tetap) x;

  /* 2. Dari berkas: buang yang sudah diwakili data sekarang (beserta biaya adminnya), lepaskan tautan grup lain. */
  select coalesce(array_agg(t->>'id'), '{}') into buang
    from jsonb_array_elements(d->'transactions') t
   where t->>'id' = any(ids) or t->>'group_id' = any(grup);

  select coalesce(jsonb_agg(
           case when t->>'group_id' is not null then t || '{"group_id": null}'::jsonb else t end), '[]'::jsonb)
    into berkas
    from jsonb_array_elements(d->'transactions') t
   where not coalesce(t->>'id' = any(buang), false)
     and not coalesce(t->>'id' = any(ids), false)
     and not coalesce(t->>'fee_of' = any(buang), false);

  /* 3. Wallet (dan induknya) yang dipakai catatan grup tetapi belum ada di cadangan. */
  with recursive w as (
    select a.id, a.induk_id from public.accounts a
     where a.user_id = uid
       and a.id::text in (select x->>'account_id' from jsonb_array_elements(tetap) x
                          union select x->>'to_account_id' from jsonb_array_elements(tetap) x)
    union
    select a.id, a.induk_id from public.accounts a join w on a.id = w.induk_id where a.user_id = uid
  )
  select coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb) into tambahan
    from public.accounts a
   where a.id in (select id from w) and a.kind <> 'tunai'
     and not exists (select 1 from jsonb_array_elements(d->'accounts') x where x->>'id' = a.id::text);

  d := d || jsonb_build_object('transactions', berkas || tetap, 'accounts', (d->'accounts') || tambahan);
  perform public.restore_backup_v3(p || jsonb_build_object('data', d));

  /* 4. Sambungkan lagi catatan grup (pemulihan melepas grup yang sudah ditinggalkan) dan wallet pencairan. */
  perform set_config('dompetku.impor', '1', true);
  update public.transactions t
     set group_id = x.group_id, group_dir = x.group_dir
    from jsonb_populate_recordset(null::public.transactions, tetap) x
   where t.id = x.id and t.user_id = uid;

  perform public._pasang_wallet_cair((x->>'group_id')::uuid, (x->>'payout_account_id')::uuid)
     from jsonb_array_elements(cair) x;

  select count(*) into minus
    from public.account_balances b
    join public.accounts a on a.id = b.id
   where a.user_id = uid and a.kind <> 'paylater' and a.archived_at is null and b.balance < 0;

  return jsonb_build_object('minus', minus);
end $$;

revoke all on function public._grup_saya() from public, anon;
revoke all on function public._pasang_wallet_cair(uuid, uuid) from public, anon;
revoke all on function public.restore_backup_v4(jsonb) from public, anon;
grant execute on function public._grup_saya() to authenticated;
grant execute on function public._pasang_wallet_cair(uuid, uuid) to authenticated;
grant execute on function public.restore_backup_v4(jsonb) to authenticated;
