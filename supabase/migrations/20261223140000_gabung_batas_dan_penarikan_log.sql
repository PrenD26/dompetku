/* Dua perbaikan Tabungan Bersama (hasil audit, 19 Des 2026).

   1. Batas percobaan kode undangan. `join_group` tidak membatasi tebakan kode. Kodenya 10 karakter heksadesimal
      (16^10, sekitar 1,1 triliun kemungkinan), jadi menebak lewat API praktis mustahil, tetapi tidak ada salahnya
      dibatasi: 10 kode salah dalam 15 menit menahan pengguna itu sementara.
      Kegagalan harus tercatat, padahal `raise exception` membatalkan semua tulisan dalam fungsi. Karena itu kode yang
      tidak ditemukan sekarang mengembalikan NULL (bukan galat), dan klien menampilkan pesan "Kode undangan tidak
      ditemukan". URUTAN RILIS: terapkan patch dan deploy klien lebih dulu, baru jalankan migrasi ini. Klien lama
      yang menerima NULL akan salah mengira berhasil bergabung.
      Batas ini per akun. Membuat akun tamu baru dibatasi oleh batas masuk anonim Supabase (Authentication → Rate Limits).

   2. Penarikan dana member yang keluar (`process_group_payouts`) menelan semua galat dengan `exception when others then null`,
      sehingga penarikan yang gagal (misalnya tidak ada wallet tujuan) diulang tiap hari tanpa jejak. Sekarang galatnya
      dicatat di `group_payout_error` (hanya terbaca lewat SQL Editor) dan dihapus saat penarikan berhasil. Wallet
      tujuan yang tidak ditemukan kini galat yang jelas, bukan galat kolom kosong.

   Aman dijalankan berulang. */

-- 1. Batas percobaan kode undangan -----------------------------------------------------------------------------
create table if not exists public.join_attempts (
  user_id uuid not null,
  at      timestamptz not null default now()
);
create index if not exists idx_join_attempts_user_at on public.join_attempts (user_id, at desc);
alter table public.join_attempts enable row level security;
revoke all on table public.join_attempts from public, anon, authenticated;

create or replace function public.join_group(p_code text)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare uid uuid := auth.uid(); gid uuid; m public.group_members;
begin
  if uid is null then raise exception 'Tidak diizinkan'; end if;
  if (select count(*) from public.join_attempts
       where user_id = uid and at > now() - interval '15 minutes') >= 10 then
    raise exception 'Terlalu banyak kode salah. Coba lagi dalam 15 menit.';
  end if;
  select group_id into gid from public.group_invites where code = upper(trim(p_code));
  if gid is null then
    /* Dicatat lalu kembali NULL (bukan galat) supaya catatannya tidak ikut dibatalkan. */
    delete from public.join_attempts where user_id = uid and at < now() - interval '1 day';
    insert into public.join_attempts (user_id) values (uid);
    return null;
  end if;
  perform 1 from public.groups where id = gid for update;
  select * into m from public.group_members where group_id = gid and user_id = uid;
  if m.user_id is not null and m.left_at is null then raise exception 'Kamu sudah bergabung di tabungan ini'; end if;
  if m.user_id is not null and m.payout_done_at is null then
    raise exception 'Penarikan dana dari keluarmu sebelumnya belum selesai. Coba lagi nanti.';
  end if;
  if (select count(*) from public.group_members where group_id = gid and left_at is null) >= 5 then
    raise exception 'Tabungan ini sudah penuh (maksimal 5 anggota)';
  end if;
  if m.user_id is null then
    insert into public.group_members (group_id, user_id) values (gid, uid);
  else
    update public.group_members
       set left_at = null, joined_at = now(), role = 'member',
           payout_account_id = null, payout_due_at = null, payout_done_at = null, payout_amount = null
     where group_id = gid and user_id = uid;
  end if;
  return gid;
end $function$;

revoke execute on function public.join_group(text) from public, anon;
grant execute on function public.join_group(text) to authenticated;

-- 2. Penarikan member keluar: catat galat ------------------------------------------------------------------------
create table if not exists public.group_payout_error (
  group_id    uuid not null,
  user_id     uuid not null,
  pesan       text,
  percobaan   integer not null default 1,
  terjadi_at  timestamptz not null default now(),
  primary key (group_id, user_id)
);
alter table public.group_payout_error enable row level security;
revoke all on table public.group_payout_error from public, anon, authenticated;

create or replace function public.process_group_payouts()
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare m record; net bigint; amt bigint; acc uuid; gname text;
        d date := (now() at time zone 'Asia/Jakarta')::date;
begin
  /* Buang catatan galat yang penarikannya sudah selesai atau anggotanya sudah tidak ada. */
  delete from public.group_payout_error e
   where not exists (select 1 from public.group_members g
                      where g.group_id = e.group_id and g.user_id = e.user_id and g.payout_done_at is null);

  for m in
    select * from public.group_members
     where left_at is not null and payout_done_at is null and payout_due_at <= now()
  loop
    begin
      select coalesce(sum(case t.kind when 'pemasukan' then t.amount else -t.amount end), 0)
        into net from public.group_transactions t
       where t.group_id = m.group_id and t.user_id = m.user_id;
      amt := least(greatest(net, 0), greatest(public.group_balance(m.group_id), 0));
      if amt > 0 then
        select name into gname from public.groups where id = m.group_id;
        acc := coalesce(
          (select id from public.accounts where id = m.payout_account_id and archived_at is null),
          (select id from public.accounts where user_id = m.user_id and kind = 'tunai'));
        if acc is null then raise exception 'Wallet tujuan penarikan tidak ditemukan'; end if;
        insert into public.group_transactions (group_id, user_id, kind, amount, category, note, occurred_on)
        values (m.group_id, m.user_id, 'penarikan', amt, 'Penarikan member keluar',
                'Penarikan dana: member keluar', d);
        insert into public.transactions (user_id, kind, account_id, amount, note, occurred_on, group_id, group_dir)
        values (m.user_id, 'transfer', acc, amt, 'Penarikan tabungan bersama ' || coalesce(gname, ''), d, m.group_id, 'in');
      end if;
      update public.group_members set payout_done_at = now(), payout_amount = amt
       where group_id = m.group_id and user_id = m.user_id;
      delete from public.group_payout_error where group_id = m.group_id and user_id = m.user_id;
    exception when others then
      insert into public.group_payout_error (group_id, user_id, pesan)
      values (m.group_id, m.user_id, sqlerrm)
      on conflict (group_id, user_id) do update
        set pesan = excluded.pesan, terjadi_at = now(),
            percobaan = public.group_payout_error.percobaan + 1;
    end;
  end loop;
end $function$;

/* Tugas terjadwal: tetap tertutup untuk peran API. */
revoke all on function public.process_group_payouts() from public, anon, authenticated;
