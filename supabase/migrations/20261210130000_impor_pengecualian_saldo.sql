/* Lanjutan 20261210120000_impor_transaksi.sql. Migrasi itu mencari pemeriksa saldo lewat pesan
   "tidak mencukupi" di badan fungsinya; di database produksi pesannya tidak tertulis di sana, jadi
   `check_balance` dan `check_tx_update` (trigger di `transactions`) tidak ikut diberi pengecualian.
   Di sini keduanya dipasang langsung lewat nama. Aman dijalankan ulang: fungsi yang sudah punya
   pengecualian `dompetku.impor` dilewati, fungsi yang tidak ada dilewati. */

do $patch$
declare
  fn text;
  def text;
  patched text;
  guard constant text :=
    E'begin\n  /* Impor e-statement (impor_transaksi) boleh membuat saldo sempat atau tetap minus. */\n'
    || E'  if coalesce(current_setting(''dompetku.impor'', true), '''') = ''1'' then\n'
    || E'    if tg_op = ''DELETE'' then return old; end if;\n'
    || E'    return new;\n'
    || E'  end if;\n';
begin
  foreach fn in array array['check_balance', 'check_tx_update'] loop
    if to_regproc('public.' || fn) is null then
      raise notice '% tidak ada, dilewati', fn;
      continue;
    end if;
    def := pg_get_functiondef(to_regproc('public.' || fn));
    if def ilike '%dompetku.impor%' then
      raise notice '% sudah punya pengecualian impor', fn;
      continue;
    end if;
    patched := regexp_replace(def, '\mbegin\M', guard, 'i');
    execute patched;
    raise notice 'pengecualian impor ditambahkan ke %', fn;
  end loop;
end
$patch$;
