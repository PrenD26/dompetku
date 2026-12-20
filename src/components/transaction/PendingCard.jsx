import { rupiah } from '../../lib/util/format'
import { btn2 } from '../../lib/view/ui'

const link = 'cursor-pointer text-sm font-medium text-brand-600 underline'

const DEBT_TITLE = {
  debt_create: 'Catat hutang/piutang',
  debt_pay: 'Pelunasan hutang/piutang',
  debt_edit: 'Ubah hutang/piutang',
  debt_delete: 'Hapus hutang/piutang',
}

function describe(x, accName, catName, invName) {
  let p = x.payload
  if (DEBT_TITLE[x.type]) {
    const amt = p.payment?.amount ?? p.debt?.amount ?? p.update?.amount
    return {
      title: DEBT_TITLE[x.type] + (p.debt?.contact_name || p.update?.contact_name ? ` · ${p.debt?.contact_name || p.update?.contact_name}` : ''),
      sub: p.payment?.paid_at ?? p.debt?.due_date ?? '',
      amount: amt != null ? rupiah(amt) : '',
      tone: '',
    }
  }
  /* Ubah / hapus transaksi: tampil sebagai transaksinya, dengan awalan jenis operasi. */
  const prefix = x.type === 'tx_edit' ? 'Ubah: ' : x.type === 'tx_delete' ? 'Hapus: ' : ''
  if (prefix) p = { ...p.old, ...(x.type === 'tx_edit' ? p.changes : {}) }
  /* Transfer + biaya admin: tampil sebagai transfernya, biaya disebut di keterangan. */
  const biaya = x.type === 'transfer_fee' && p.fee > 0 ? ` · biaya ${rupiah(p.fee)}` : ''
  if (x.type === 'transfer_fee') p = p.transfer
  if (x.type === 'trade') {
    const buy = p.kind === 'beli'
    return {
      title: `${buy ? 'Beli' : p.kind === 'dividen' ? 'Dividen' : 'Jual'} ${invName[p.investment_id] ?? 'investasi'}`,
      sub: p.occurred_on,
      amount: rupiah(p.amount),
      tone: '',
    }
  }
  if (x.type === 'price') {
    return {
      title: `Perbarui harga ${invName[p.investment_id] ?? 'investasi'}`,
      sub: p.price_updated_at,
      amount: rupiah(p.current_price),
      tone: '',
    }
  }
  const isIn = p.kind === 'pemasukan'
  return {
    title: prefix + (p.kind === 'transfer'
      ? `Transfer ${accName[p.account_id] ?? ''} ke ${accName[p.to_account_id] ?? ''}`
      : p.note || catName[p.category_id] || (isIn ? 'Pemasukan' : 'Pengeluaran')),
    sub: p.occurred_on + biaya,
    amount: (isIn ? '+ ' : p.kind === 'pengeluaran' ? '- ' : '') + rupiah(p.amount),
    tone: isIn ? 'text-pos' : p.kind === 'pengeluaran' ? 'text-neg' : '',
  }
}

export default function PendingCard({ items, accName, catName, invName = {}, online, onSyncNow, onRetry, onRemove }) {
  if (items.length === 0) return null
  const waiting = items.filter((x) => x.status === 'pending').length
  return (
    <section className="wgt wgt-warn !rounded-[24px] !px-3.5 !py-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-[14px] font-bold">Menunggu dikirim ({items.length})</h2>
        {waiting > 0 && online && (
          <button className={btn2} onClick={onSyncNow}>Kirim sekarang</button>
        )}
      </div>
      {!online && waiting > 0 && (
        <p className="mt-1 text-xs text-muted">Akan terkirim otomatis saat internet kembali.</p>
      )}
      {items.map((x) => {
        const d = describe(x, accName, catName, invName)
        return (
          <div key={x.id} className="mt-3 border-t border-[var(--line)] pt-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-medium">{d.title}</div>
                <div className="text-xs text-muted">{d.sub}</div>
              </div>
              <b className={d.tone}>{d.amount}</b>
            </div>
            {x.status === 'failed' ? (
              <>
                <p className="mt-1 text-xs text-neg">Ditolak: {x.error}</p>
                <div className="mt-1 flex gap-4">
                  <button className={link} onClick={() => onRetry(x.id)}>Coba lagi</button>
                  <button className={link} onClick={() => onRemove(x.id)}>Hapus</button>
                </div>
              </>
            ) : (
              <div className="mt-1 flex items-center gap-4 text-xs text-muted">
                Menunggu dikirim
                <button className={link} onClick={() => onRemove(x.id)}>Hapus</button>
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
}
