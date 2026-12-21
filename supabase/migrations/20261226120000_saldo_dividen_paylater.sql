/* Saldo wallet: dividen ikut dihitung, paylater tidak ditolak, dan view ikut aturan RLS pemanggil.

   Hasil audit definisi database 21 Des 2026. TINJAU DULU sebelum dijalankan (lihat "Pratinjau" di bawah).

   1. `account_balances` hanya menghitung trade `beli` dan `jual`. Trade `dividen` (dividen, kupon, bunga cair,
      bagi hasil) tidak pernah menambah saldo wallet di database, padahal migrasi dividen_bunga_kurs, tampilan
      transaksi, dan proyeksi antrean offline semuanya menganggapnya uang masuk. Sekarang dihitung seperti `jual`
      (jumlah - biaya).
      AKIBAT: saldo wallet yang pernah menerima dividen naik sebesar total dividennya. Bila selisih itu dulu sudah
      kamu tutup dengan "Sesuaikan saldo", saldonya kini kelebihan sebanyak itu: sesuaikan lagi.

   2. `check_balance` (sebelum catat) dan `check_tx_update` (sesudah ubah) menolak saldo minus untuk semua jenis
      wallet. Saldo minus di wallet paylater adalah tagihan, bukan kekurangan uang (src/lib/finance/paylater.js),
      jadi wallet paylater dikecualikan. Selain itu isi kedua fungsi sama persis dengan yang berjalan sekarang.

   3. View dibuat `security_invoker`: kueri pengguna lewat view ini memakai RLS tabel `accounts` dan `transactions`
      atas nama pengguna itu sendiri. Tanpa opsi ini view berjalan sebagai pemiliknya (melewati RLS) dan, karena
      tidak punya `where user_id = auth.uid()`, bisa memperlihatkan saldo semua pengguna. Fungsi `security definer`
      (`check_balance`, dst.) berjalan sebagai pemilik sehingga tidak terpengaruh.
      Catatan: `create or replace view` mengganti seluruh opsi view, jadi opsinya harus ditulis eksplisit.

   Pratinjau (jalankan di SQL Editor sebelum migrasi ini):
     -- dampak dividen per wallet
     select a.name, sum(t.amount - t.fee) as tambahan
       from public.investment_trades t join public.accounts a on a.id = t.account_id
      where t.kind = 'dividen' group by a.name order by 2 desc;
     -- apakah view sudah security_invoker?
     select relname, reloptions from pg_class where relname = 'account_balances';

   Aman dijalankan ulang. */

create or replace view public.account_balances
with (security_invoker = true) as
 SELECT id,
    user_id,
    name,
    kind,
    opening_balance::numeric + COALESCE(( SELECT sum(t.amount) AS sum
           FROM transactions t
          WHERE t.account_id = a.id AND t.kind = 'pemasukan'::text), 0::numeric) - COALESCE(( SELECT sum(t.amount) AS sum
           FROM transactions t
          WHERE t.account_id = a.id AND (t.kind = 'pengeluaran'::text OR t.kind = 'transfer'::text AND COALESCE(t.group_dir, 'out'::text) = 'out'::text)), 0::numeric) + COALESCE(( SELECT sum(t.amount) AS sum
           FROM transactions t
          WHERE t.account_id = a.id AND t.kind = 'transfer'::text AND t.group_dir = 'in'::text), 0::numeric) + COALESCE(( SELECT sum(t.amount) AS sum
           FROM transactions t
          WHERE t.to_account_id = a.id AND t.kind = 'transfer'::text), 0::numeric) - COALESCE(( SELECT sum(it.amount + it.fee) AS sum
           FROM investment_trades it
          WHERE it.account_id = a.id AND it.kind = 'beli'::text), 0::numeric) + COALESCE(( SELECT sum(it.amount - it.fee) AS sum
           FROM investment_trades it
          WHERE it.account_id = a.id AND it.kind IN ('jual'::text, 'dividen'::text)), 0::numeric) AS balance,
    archived_at
   FROM accounts a;

grant select on public.account_balances to authenticated;

create or replace function public.check_balance()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare saldo bigint; arsip timestamptz; jenis text;
begin
  /* Impor e-statement (impor_transaksi) boleh membuat saldo sempat atau tetap minus. */
  if coalesce(current_setting('dompetku.impor', true), '') = '1' then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  select archived_at, kind into arsip, jenis from public.accounts where id = new.account_id;
  if arsip is not null then raise exception 'Wallet sudah diarsipkan'; end if;
  if new.to_account_id is not null then
    select archived_at into arsip from public.accounts where id = new.to_account_id;
    if arsip is not null then raise exception 'Wallet tujuan sudah diarsipkan'; end if;
  end if;
  /* Paylater: saldo minus = tagihan, bukan kekurangan uang. */
  if new.kind in ('pengeluaran', 'transfer') and coalesce(new.group_dir, '') <> 'in' and coalesce(jenis, '') <> 'paylater' then
    select b.balance into saldo from public.account_balances b where b.id = new.account_id;
    if coalesce(saldo, 0) < new.amount then raise exception 'Saldo tidak mencukupi'; end if;
  end if;
  return new;
end $function$;

create or replace function public.check_tx_update()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare bad int;
begin
  /* Impor e-statement (impor_transaksi) boleh membuat saldo sempat atau tetap minus. */
  if coalesce(current_setting('dompetku.impor', true), '') = '1' then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if old.group_id is not null and pg_trigger_depth() = 1 then
    raise exception 'Setoran tabungan bersama diubah dari halaman tabungan bersama.';
  end if;
  if exists (select 1 from public.accounts where archived_at is not null
             and id in (old.account_id, coalesce(old.to_account_id, old.account_id),
                        new.account_id, coalesce(new.to_account_id, new.account_id))) then
    raise exception 'Catatan ini memakai wallet yang diarsipkan. Pulihkan wallet dulu sebelum mengubahnya.';
  end if;
  select count(*) into bad from public.account_balances b
   where b.balance < 0
     and b.kind <> 'paylater'
     and b.id in (old.account_id, coalesce(old.to_account_id, old.account_id),
                  new.account_id, coalesce(new.to_account_id, new.account_id));
  if bad > 0 then raise exception 'Saldo tidak mencukupi'; end if;
  return null;
end $function$;
