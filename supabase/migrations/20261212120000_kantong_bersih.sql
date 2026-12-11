/* Kantong fase 5 (docs/kantong.md): kolom teks lama `accounts.induk` (20261211130000_wallet_induk.sql) dihapus.
   Sejak fase 5 aplikasi tidak lagi membaca atau menulisnya; induk kantong hanya `accounts.induk_id`.

   Sebelum kolomnya dihapus, sisa kelompok teks yang belum punya induk_id (dua wallet aktif atau lebih berteks
   induk sama) dipindahkan: induk dipilih dari anggota yang sudah punya kantong, lalu yang namanya sama dengan
   nama kelompok, lalu yang bernama "utama", lalu urutan nama; anggota lain menjadi kantongnya. Wallet yang sudah
   punya kantong atau sudah berinduk tidak diubah. Kelompok yang hanya punya satu wallet aktif tidak perlu apa-apa.

   Aman dijalankan ulang: tanpa kolom `induk`, langkah ini dilewati. Bila ada objek lain (mis. view) yang masih
   memakai kolom itu, kolomnya dibiarkan (aplikasi tidak memakainya) dan hanya muncul catatan. */

do $bersih$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'accounts' and column_name = 'induk'
  ) then
    raise notice 'kolom accounts.induk sudah tidak ada, tidak ada yang dibersihkan';
    return;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'accounts' and column_name = 'induk_id'
  ) then
    execute $q$
      with grp as (
        select user_id, lower(regexp_replace(induk, '[^[:alnum:]]+', '', 'g')) as k
        from public.accounts
        where induk is not null and induk_id is null and archived_at is null
        group by 1, 2
        having count(*) >= 2
      ),
      calon as (
        select distinct on (a.user_id, g.k) a.user_id, g.k, a.id
        from public.accounts a
        join grp g on g.user_id = a.user_id
          and lower(regexp_replace(coalesce(a.induk, ''), '[^[:alnum:]]+', '', 'g')) = g.k
        where a.archived_at is null and a.induk_id is null
        order by a.user_id, g.k,
          exists (select 1 from public.accounts x where x.induk_id = a.id) desc,
          (lower(regexp_replace(a.name, '[^[:alnum:]]+', '', 'g')) = g.k) desc,
          (a.name ~* '(tabungan utama|rekening utama|main pocket|utama)') desc,
          a.name
      )
      update public.accounts c
      set induk_id = m.id
      from calon m
      where c.user_id = m.user_id
        and c.archived_at is null
        and c.induk is not null
        and lower(regexp_replace(c.induk, '[^[:alnum:]]+', '', 'g')) = m.k
        and c.id <> m.id
        and c.induk_id is null
        and not exists (select 1 from public.accounts x where x.induk_id = c.id)
    $q$;
  end if;

  begin
    alter table public.accounts drop column induk;
  exception when dependent_objects_still_exist then
    raise notice 'kolom accounts.induk dibiarkan: masih dipakai objek lain (aplikasi tidak memakainya)';
  end;
end
$bersih$;
