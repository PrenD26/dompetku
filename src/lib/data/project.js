/* Tampilan = data server + antrean yang menunggu dikirim. Murni (tanpa React/Supabase) supaya bisa diuji lewat Node:
   `npm run test:antrean`. Jenis antrean dijelaskan di offline.js. */
import { buildFeeTx, feeId } from './antreanTransfer.js'

export function project(d, queue) {
  const delta = {}
  const add = (id, v) => { if (id) delta[id] = (delta[id] ?? 0) + v }
  const applyTx = (p) => {
    const a = Number(p.amount)
    if (p.kind === 'pemasukan') add(p.account_id, a)
    else if (p.kind === 'pengeluaran') add(p.account_id, -a)
    else { add(p.account_id, -a); add(p.to_account_id, a) }
  }
  const newTxs = []
  const newTrades = []
  const prices = {}
  let debts = d.debts ? [...d.debts] : undefined
  const edits = new Map()
  const removed = new Set()
  const undo = (o) => applyTx({ ...o, amount: -Number(o.amount) })
  for (const x of queue) {
    if (x.status !== 'pending') continue
    const p = x.payload
    const created_at = new Date(x.createdAt).toISOString()
    if (x.type === 'tx') {
      applyTx(p)
      newTxs.push({ ...p, id: x.id, pending: true, created_at })
    } else if (x.type === 'transfer_fee') {
      applyTx(p.transfer)
      newTxs.push({ ...p.transfer, id: x.id, pending: true, created_at })
      if (p.fee > 0) {
        const fee = buildFeeTx(x.id, p.transfer, p.fee)
        applyTx(fee)
        newTxs.push({ ...fee, id: feeId(x.id), pending: true, created_at })
      }
    } else if (x.type === 'tx_edit') {
      undo(p.old)
      applyTx({ ...p.old, ...p.changes })
      edits.set(p.txId, { ...(edits.get(p.txId) ?? {}), ...p.changes })
    } else if (x.type === 'tx_delete') {
      undo(p.old)
      removed.add(p.txId)
      /* Biaya admin menempel pada transfernya dan ikut terhapus di server (on delete cascade). */
      for (const f of d.txs) if (f.fee_of === p.txId && !removed.has(f.id)) { undo(f); removed.add(f.id) }
    } else if (x.type === 'trade') {
      const a = Number(p.amount)
      const f = Number(p.fee || 0)
      if (p.account_id) add(p.account_id, p.kind === 'beli' ? -(a + f) : a - f)
      newTrades.push({ ...p, id: x.id, pending: true, created_at })
    } else if (x.type === 'price') {
      prices[p.investment_id] = p
    } else if (x.type === 'debt_create' && debts) {
      if (p.cashflow) applyTx(p.cashflow)
      if (p.debt && !debts.some((d2) => d2.id === p.debt.id)) debts.unshift({ ...p.debt, pending: true })
    } else if (x.type === 'debt_pay' && debts) {
      if (p.cashflow) applyTx(p.cashflow)
      debts = debts.map((d2) => (d2.id === p.debtId ? { ...d2, ...(p.debtUpdate || {}), pending: true } : d2))
    } else if (x.type === 'debt_edit' && debts) {
      if (p.correction) applyTx(p.correction)
      debts = debts.map((d2) => (d2.id === p.debtId ? { ...d2, ...(p.update || {}), pending: true } : d2))
    } else if (x.type === 'debt_delete' && debts) {
      for (const tx of p.reversals || []) applyTx(tx)
      debts = debts.filter((d2) => d2.id !== p.debtId)
    }
  }
  return {
    accounts: d.accounts.map((a) => ({ ...a, balance: Number(a.balance) + (delta[a.id] ?? 0) })),
    txs: [
      ...newTxs,
      ...(removed.size || edits.size
        ? d.txs.filter((t) => !removed.has(t.id)).map((t) => (edits.has(t.id) ? { ...t, ...edits.get(t.id), pending: true } : t))
        : d.txs),
    ],
    trades: [...d.trades, ...newTrades],
    investments: d.investments.map((i) =>
      prices[i.id]
        ? { ...i, current_price: prices[i.id].current_price, price_source: 'manual', price_updated_at: prices[i.id].price_updated_at }
        : i
    ),
    ...(debts ? { debts } : {}),
  }
}
