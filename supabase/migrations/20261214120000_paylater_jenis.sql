/* Jenis wallet "paylater" (SPayLater, GoPayLater, Kredivo, kartu kredit, ...).

   - `accounts.kind` menerima nilai baru 'paylater' di samping 'bank', 'ewallet', dan 'tunai'.
     Pembukuannya tidak berubah: saldo minus wallet paylater dibaca aplikasi sebagai tagihan
     (lihat src/lib/finance/paylater.js).
   - Kolom `kind` bisa berupa enum atau teks ber-CHECK, tergantung bagaimana tabel dibuat. Berkas ini
     memeriksa keduanya: enum diberi nilai baru; CHECK lama (yang menyebut kind dan 'tunai' tetapi belum
     'paylater') diganti dengan CHECK yang memuat keempat jenis.

   Aman dijalankan ulang. Klien tetap jalan bila migrasi ini belum dijalankan: hanya memilih jenis
   Paylater yang ditolak, dengan pesan "Jalankan migrasi terbaru dulu". */

do $$
declare
  enum_type regtype;
  old record;
  dropped boolean := false;
begin
  select a.atttypid::regtype into enum_type
  from pg_attribute a
  join pg_type t on t.oid = a.atttypid
  where a.attrelid = 'public.accounts'::regclass
    and a.attname = 'kind'
    and t.typtype = 'e';

  if enum_type is not null then
    execute format('alter type %s add value if not exists %L', enum_type, 'paylater');
    return;
  end if;

  for old in
    select conname
    from pg_constraint
    where conrelid = 'public.accounts'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%kind%'
      and pg_get_constraintdef(oid) ilike '%tunai%'
      and pg_get_constraintdef(oid) not ilike '%paylater%'
  loop
    execute format('alter table public.accounts drop constraint %I', old.conname);
    dropped := true;
  end loop;

  if dropped then
    alter table public.accounts
      add constraint accounts_kind_check check (kind in ('bank', 'ewallet', 'tunai', 'paylater'));
  end if;
end
$$;
