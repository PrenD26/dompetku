/* Kantong fase 1 (docs/kantong.md): kantong menunjuk wallet induknya lewat `accounts.induk_id`.

   Wallet utama ADALAH induk: "BCA" punya kantong "Liburan" dan "Darurat"; saldo BCA sendiri = kantong utama.
   Semua jenis wallet boleh punya kantong, termasuk tunai. Hanya satu tingkat: kantong tidak bisa punya
   kantong, dan wallet yang sudah punya kantong tidak bisa jadi kantong wallet lain.

   Kolom teks `induk` (20261211130000_wallet_induk.sql) masih dibaca sebagai cadangan untuk kelompok yang belum
   punya induk_id, dan baru dihapus di fase 5. Aman dijalankan ulang. */

alter table public.accounts
  add column if not exists induk_id uuid references public.accounts (id) on delete set null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'accounts_induk_bukan_diri') then
    alter table public.accounts
      add constraint accounts_induk_bukan_diri check (induk_id is null or induk_id <> id);
  end if;
end
$$;

create index if not exists accounts_induk_id on public.accounts (induk_id) where induk_id is not null;

create or replace function public.accounts_cek_induk() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p record;
begin
  if new.induk_id is null then return new; end if;
  select user_id, induk_id into p from public.accounts where id = new.induk_id;
  if not found or p.user_id is distinct from new.user_id then
    raise exception 'Wallet induk kantong tidak ditemukan.';
  end if;
  if p.induk_id is not null then
    raise exception 'Kantong tidak bisa punya kantong sendiri.';
  end if;
  if exists (select 1 from public.accounts where induk_id = new.id) then
    raise exception 'Wallet yang punya kantong tidak bisa jadi kantong wallet lain.';
  end if;
  return new;
end
$$;

drop trigger if exists accounts_cek_induk on public.accounts;
create trigger accounts_cek_induk
  before insert or update of induk_id on public.accounts
  for each row execute function public.accounts_cek_induk();

/* Isi induk_id dari kelompok teks lama. Induk kelompok = wallet pengguna yang namanya sama dengan nama induk
   ("Krom"), atau anggota kelompok yang bernama utama ("Krom · Tabungan Utama"). Kelompok tanpa calon induk
   dibiarkan; aplikasi tetap mengelompokkannya lewat teks sampai pengguna memilih induknya (fase 4).
   Kolom teks `induk` hanya ada bila 20261211130000_wallet_induk.sql pernah dijalankan; tanpa kolom itu tidak
   ada kelompok lama yang perlu dipindah, jadi langkah ini dilewati. */
do $isi$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'accounts' and column_name = 'induk'
  ) then
    raise notice 'kolom accounts.induk tidak ada, isi awal induk_id dilewati';
    return;
  end if;
  execute $q$
    with grp as (
      select distinct user_id, lower(regexp_replace(induk, '[^[:alnum:]]+', '', 'g')) as k
      from public.accounts
      where induk is not null and induk_id is null
    ),
    calon as (
      select distinct on (a.user_id, g.k) a.user_id, g.k, a.id
      from public.accounts a
      join grp g on g.user_id = a.user_id
      where a.archived_at is null
        and a.induk_id is null
        and (
          lower(regexp_replace(a.name, '[^[:alnum:]]+', '', 'g')) = g.k
          or (lower(regexp_replace(coalesce(a.induk, ''), '[^[:alnum:]]+', '', 'g')) = g.k
              and a.name ~* '(tabungan utama|rekening utama|main pocket|utama)')
        )
      order by a.user_id, g.k,
        (lower(regexp_replace(a.name, '[^[:alnum:]]+', '', 'g')) = g.k) desc,
        a.name
    )
    update public.accounts c
    set induk_id = m.id
    from calon m
    where c.user_id = m.user_id
      and c.induk is not null
      and lower(regexp_replace(c.induk, '[^[:alnum:]]+', '', 'g')) = m.k
      and c.id <> m.id
      and c.induk_id is null
  $q$;
end
$isi$;
