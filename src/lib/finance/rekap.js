/* Rekap satu siklus yang sudah selesai, dibanding siklus sebelumnya. Murni. */
import { cycleFor, prevCycle } from './budget.js'

const num = (v) => Number(v) || 0

export function rekap({ txs = [], categories = [], snapshots = [], paydayDay = null, skip = new Set() } = {}, now = new Date()) {
  const cycle = prevCycle(paydayDay, cycleFor(paydayDay, now))
  const before = prevCycle(paydayDay, cycle)
  let masuk = 0
  let keluar = 0
  const cat = {}
  const old = {}
  const day = {}
  for (const t of txs) {
    if (skip.has(String(t.category_id))) continue
    const a = num(t.amount)
    const out = t.kind === 'pengeluaran'
    if (cycle.inCycle(t.occurred_on)) {
      if (t.kind === 'pemasukan') masuk += a
      if (!out) continue
      keluar += a
      cat[t.category_id] = (cat[t.category_id] ?? 0) + a
      day[t.occurred_on] = (day[t.occurred_on] ?? 0) + a
    } else if (out && before.inCycle(t.occurred_on)) old[t.category_id] = (old[t.category_id] ?? 0) + a
  }
  /* Dipilih menurut kenaikan RUPIAH terbesar (persen saja membesar-besarkan kategori kecil). */
  let naik = null
  for (const [id, amount] of Object.entries(cat)) {
    const prev = old[id] ?? 0
    if (prev > 0 && amount > prev && (!naik || amount - prev > naik.amount - naik.prev)) {
      const name = categories.find((c) => String(c.id) === id)?.name ?? 'Tanpa kategori'
      naik = { name, amount, prev, pct: Math.round(((amount - prev) / prev) * 100) }
    }
  }
  const boros = Object.entries(day).sort((a, b) => b[1] - a[1])[0]
  /* Kekayaan = snapshot terakhir di siklus itu (saldo + investasi). */
  const worth = (c) => {
    const rows = snapshots.filter((s) => s.day && c.inCycle(s.day)).sort((a, b) => a.day.localeCompare(b.day))
    const last = rows[rows.length - 1]
    return last ? num(last.saldo) + num(last.investasi) : null
  }
  const w0 = worth(before)
  const w1 = worth(cycle)
  return {
    start: cycle.start, end: cycle.end, masuk, keluar, sisa: masuk - keluar,
    pctSisa: masuk > 0 ? Math.round(((masuk - keluar) / masuk) * 100) : null,
    naik,
    boros: boros ? { date: boros[0], amount: boros[1] } : null,
    kekayaan: w0 != null && w1 != null ? { before: w0, after: w1, diff: w1 - w0, pct: w0 > 0 ? Math.round(((w1 - w0) / w0) * 100) : null } : null,
    empty: masuk === 0 && keluar === 0,
  }
}
