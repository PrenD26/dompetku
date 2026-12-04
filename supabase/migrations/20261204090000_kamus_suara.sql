-- Kosakata suara bersama: kata → kategori umum, dari suara anonim banyak pengguna.
--
-- Jalankan dengan `supabase db push` (atau tempel ke SQL Editor) SEBELUM memasang versi
-- aplikasi 1.4.4. Semua objek baru; tidak mengubah tabel yang sudah ada. Tanpa migrasi ini
-- aplikasi tetap jalan (panggilan gagal diam-diam, kosakata bersama kosong).
--
-- Yang disimpan hanya (pengguna, kata, jenis, kategori umum). Tidak ada kalimat, nominal,
-- catatan, nama wallet, atau id. Tabel tidak bisa dibaca/ditulis langsung oleh klien; semua
-- lewat dua fungsi di bawah. Sebuah kata baru dibagikan ke semua orang bila ≥ 5 pengguna
-- BERBEDA memilih kategori yang sama dan kategori itu ≥ 60% dari seluruh suara kata tersebut.

create table if not exists public.voice_votes (
  user_id uuid not null references auth.users(id) on delete cascade,
  term text not null check (term ~ '^[a-z]{3,20}$'),
  kind text not null check (kind in ('pengeluaran', 'pemasukan')),
  category text not null check (category ~ '^[a-z]+( [a-z]+)*$' and length(category) <= 40),
  voted_at timestamptz not null default now(),
  -- satu suara per pengguna per kata+jenis; mengubah pilihan menimpa yang lama
  primary key (user_id, term, kind)
);

create index if not exists voice_votes_term_idx on public.voice_votes (term, kind, category);

alter table public.voice_votes enable row level security;
revoke all on public.voice_votes from anon, authenticated;

create or replace function public.kamus_suara_pilih(p_terms text[], p_kind text, p_category text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t text;
begin
  if auth.uid() is null then raise exception 'unauthorized'; end if;
  if p_kind not in ('pengeluaran', 'pemasukan') then raise exception 'bad_input'; end if;
  if p_category is null or p_category !~ '^[a-z]+( [a-z]+)*$' or length(p_category) > 40 then raise exception 'bad_input'; end if;
  if coalesce(array_length(p_terms, 1), 0) not between 1 and 8 then raise exception 'bad_input'; end if;
  -- batas wajar per pengguna, supaya satu akun tidak membanjiri tabel
  if (select count(*) from public.voice_votes where user_id = auth.uid()) >= 3000 then return; end if;

  foreach t in array p_terms loop
    if t ~ '^[a-z]{3,20}$' then
      insert into public.voice_votes (user_id, term, kind, category)
      values (auth.uid(), t, p_kind, p_category)
      on conflict (user_id, term, kind)
      do update set category = excluded.category, voted_at = now();
    end if;
  end loop;
end;
$$;

create or replace function public.kamus_suara_baca()
returns table (term text, kind text, category text, voters integer)
language sql
stable
security definer
set search_path = public
as $$
  with per_cat as (
    select v.term, v.kind, v.category, count(*)::int as voters
    from public.voice_votes v
    group by v.term, v.kind, v.category
  ),
  per_term as (
    select p.term, p.kind, sum(p.voters)::int as total
    from per_cat p
    group by p.term, p.kind
  )
  select c.term, c.kind, c.category, c.voters
  from per_cat c
  join per_term t on t.term = c.term and t.kind = c.kind
  where c.voters >= 5
    and c.voters::numeric / t.total >= 0.6
  order by c.voters desc
  limit 3000;
$$;

revoke all on function public.kamus_suara_pilih(text[], text, text) from public, anon;
revoke all on function public.kamus_suara_baca() from public, anon;
grant execute on function public.kamus_suara_pilih(text[], text, text) to authenticated;
grant execute on function public.kamus_suara_baca() to authenticated;

comment on table public.voice_votes is 'Suara anonim kata → kategori umum untuk kosakata suara bersama (AvaraAI). Hanya lewat fungsi.';
