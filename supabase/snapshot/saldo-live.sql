/* SNAPSHOT, BUKAN MIGRASI: jangan dijalankan. Salinan definisi yang aktif di database produksi, diambil 21 Des 2026
   lewat `pg_get_viewdef` / `pg_get_functiondef` (sebelum migrasi 20261226120000_saldo_dividen_paylater).
   Penjelasannya ada di docs/aturan-saldo.md. Setelah migrasi itu dijalankan, view-nya `security_invoker`, menghitung
   `dividen`, dan `check_balance`/`check_tx_update` mengecualikan paylater: ekspor ulang berkas ini dan fungsi-saldo.sql. */

-- View account_balances (sumber semua saldo wallet).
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
          WHERE it.account_id = a.id AND it.kind = 'jual'::text), 0::numeric) AS balance,
    archived_at
   FROM accounts a;

-- Pemicu di accounts dan transactions (pg_get_triggerdef).
CREATE TRIGGER accounts_cek_arsip BEFORE UPDATE OF archived_at ON public.accounts FOR EACH ROW EXECUTE FUNCTION accounts_cek_arsip()
CREATE TRIGGER accounts_cek_induk BEFORE INSERT OR UPDATE OF induk_id ON public.accounts FOR EACH ROW EXECUTE FUNCTION accounts_cek_induk()
CREATE TRIGGER accounts_guard BEFORE UPDATE ON public.accounts FOR EACH ROW EXECUTE FUNCTION guard_accounts()
CREATE TRIGGER transactions_block_archived BEFORE DELETE ON public.transactions FOR EACH ROW EXECUTE FUNCTION block_archived_delete()
CREATE TRIGGER transactions_check_balance BEFORE INSERT ON public.transactions FOR EACH ROW EXECUTE FUNCTION check_balance()
CREATE TRIGGER transactions_check_update AFTER UPDATE ON public.transactions FOR EACH ROW EXECUTE FUNCTION check_tx_update()

-- archive_wallet (tidak ada di migrasi mana pun).
CREATE OR REPLACE FUNCTION public.archive_wallet(p_id uuid, p_to uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare w record; saldo bigint;
begin
  select * into w from public.accounts where id = p_id and user_id = auth.uid();
  if w.id is null then raise exception 'Wallet tidak ditemukan'; end if;
  if w.kind = 'tunai' then raise exception 'Wallet Tunai tidak bisa diarsipkan'; end if;
  select b.balance into saldo from public.account_balances b where b.id = p_id;
  if coalesce(saldo, 0) > 0 then
    if p_to is null or p_to = p_id then
      raise exception 'Pilih wallet tujuan untuk memindahkan saldo';
    end if;
    insert into public.transactions (account_id, to_account_id, kind, amount, note)
    values (p_id, p_to, 'transfer', saldo, 'Pindah saldo (wallet diarsipkan)');
  end if;
  update public.accounts set archived_at = now() where id = p_id;
end $function$
