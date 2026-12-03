// Perhitungan riwayat langsung di HP (tanpa server), dari seluruh data yang tersimpan
const ymd = (d) => d.toLocaleDateString('en-CA')

export function monthlySummary(txs, n, trades = [], includeInv = false) {
  const now = new Date()
  const map = {}
  for (let i = n - 1; i >= 0; i--) {
    const key = ymd(new Date(now.getFullYear(), now.getMonth() - i, 1))
    map[key.slice(0, 7)] = { month: key, income: 0, expense: 0 }
  }
  for (const t of txs) {
    const m = map[t.occurred_on.slice(0, 7)]
    if (!m) continue
    if (t.kind === 'pemasukan') m.income += Number(t.amount)
    else if (t.kind === 'pengeluaran') m.expense += Number(t.amount)
  }
  if (includeInv) {
    for (const t of trades) {
      const m = map[t.occurred_on.slice(0, 7)]
      if (!m || !t.account_id) continue
      if (t.kind === 'beli') m.expense += Number(t.amount) + Number(t.fee || 0)
      else m.income += Number(t.amount) - Number(t.fee || 0)
    }
  }
  return Object.values(map)
}

export function categorySummary(txs, month, trades = [], includeInv = false) {
  const prefix = month.slice(0, 7)
  const map = {}
  for (const t of txs) {
    if (!t.occurred_on.startsWith(prefix)) continue
    if (t.kind !== 'pemasukan' && t.kind !== 'pengeluaran') continue
    const k = `${t.kind}|${t.category_id ?? ''}`
    map[k] ??= { category_id: t.category_id, kind: t.kind, total: 0 }
    map[k].total += Number(t.amount)
  }
  if (includeInv) {
    for (const t of trades) {
      if (!t.account_id || !t.occurred_on.startsWith(prefix)) continue
      const buy = t.kind === 'beli'
      const key = buy ? '__inv_beli' : '__inv_jual'
      map[key] ??= { category_id: key, kind: buy ? 'pengeluaran' : 'pemasukan', total: 0 }
      map[key].total += buy ? Number(t.amount) + Number(t.fee || 0) : Number(t.amount) - Number(t.fee || 0)
    }
  }
  return Object.values(map)
}

// Perkiraan nilai investasi sebesar modal (dipakai kalau belum ada foto harian)
function costEstimate(trades, upTo) {
  const by = {}
  for (const t of trades) {
    if (t.occurred_on > upTo) continue
    const s = (by[t.investment_id] ??= { qty: 0, cost: 0, buyQty: 0 })
    const q = Number(t.quantity)
    if (t.kind === 'beli') {
      s.qty += q
      s.buyQty += q
      s.cost += Number(t.amount) + Number(t.fee)
    } else {
      s.qty -= q
    }
  }
  return Object.values(by).reduce(
    (sum, s) => (s.qty > 1e-9 && s.buyQty > 0 ? sum + Math.round((s.cost / s.buyQty) * s.qty) : sum),
    0
  )
}

/* Bagian bersih per tabungan bersama (group_id → nilai). Pemasukan tanpa
   `ref_tx` adalah setoran dari buku pribadi, bukan uang baru yang masuk grup,
   jadi dilewati. Grup yang sudah minus dihitung 0 oleh `groupShare`. */
export function groupShares(gtx, upTo) {
  const by = {}
  for (const t of gtx) {
    if (upTo && t.occurred_on > upTo) continue
    if (t.kind === 'pemasukan' && !t.ref_tx) continue
    by[t.group_id] = (by[t.group_id] ?? 0) + (t.kind === 'pemasukan' ? Number(t.amount) : -Number(t.amount))
  }
  return by
}

export function groupShare(gtx, upTo) {
  return Object.values(groupShares(gtx, upTo)).reduce((s, v) => s + Math.max(0, v), 0)
}

export function wealthHistory({ openings, txs, trades, snapshots, months, gtx = [] }) {
  const now = new Date()
  const today = ymd(now)
  const snaps = [...snapshots].sort((a, b) => a.day.localeCompare(b.day))
  const openSum = openings.reduce((s, o) => s + Number(o.opening_balance), 0)
  const rows = []
  for (let i = months - 1; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const endOfMonth = ymd(new Date(start.getFullYear(), start.getMonth() + 1, 0))
    const me = endOfMonth < today ? endOfMonth : today
    let saldo = openSum
    for (const t of txs) {
      if (t.occurred_on > me) continue
      if (t.kind === 'pemasukan') saldo += Number(t.amount)
      else if (t.kind === 'pengeluaran') saldo -= Number(t.amount)
              else if (t.kind === 'transfer' && !t.to_account_id) saldo += t.group_dir === 'in' ? Number(t.amount) : -Number(t.amount)
    }
    for (const t of trades) {
      if (!t.account_id || t.occurred_on > me) continue
      saldo += t.kind === 'beli' ? -(Number(t.amount) + Number(t.fee)) : Number(t.amount) - Number(t.fee)
    }
    let snap = null
    for (const s of snaps) {
      if (s.day <= me) snap = s
      else break
    }
    rows.push({
      month_start: ymd(start),
      month_end: me,
      saldo,
      investasi: snap ? Number(snap.investasi) : costEstimate(trades, me),
            tabungan: groupShare(gtx, me),
      estimated: !snap,
    })
  }
  return rows
}
