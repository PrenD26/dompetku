/* Wallet berinduk: kantong sebuah bank (Krom, blu) dikelompokkan di bawah nama banknya.
   Induk cuma teks (mis. 'Krom'), bukan referensi ke wallet lain. Aman dijalankan ulang. */

alter table public.accounts
  add column if not exists induk text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'accounts_induk_len') then
    alter table public.accounts
      add constraint accounts_induk_len check (induk is null or char_length(induk) between 1 and 30);
  end if;
end
$$;
