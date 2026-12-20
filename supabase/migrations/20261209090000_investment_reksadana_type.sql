-- Jenis investasi "reksadana".
--
-- Skema dasar tabel `investments` dibuat langsung di Supabase dan tidak ada di
-- repo ini, jadi constraint-nya dicari lewat kolom `type` (bukan nama), lalu
-- dipasang ulang dengan daftar yang diperluas. `not valid` membuat baris lama
-- tidak dipindai: data lama tetap utuh dan hanya baris baru yang diperiksa.
do $$
declare
  con record;
begin
  alter table public.investments drop constraint if exists investments_type_check;

  for con in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'investments'
      and c.contype = 'c'
      and c.conkey = array(
        select a.attnum
        from pg_attribute a
        where a.attrelid = t.oid and a.attname = 'type'
      )
  loop
    execute format('alter table public.investments drop constraint %I', con.conname);
  end loop;
end $$;

alter table public.investments
  add constraint investments_type_check
  check (type in ('emas', 'saham', 'deposito', 'reksadana', 'lainnya'))
  not valid;
