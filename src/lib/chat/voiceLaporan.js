/* Pertanyaan suara: laporan pengeluaran (terbesar, per kategori, per wallet, arus, tren, perbandingan). */

import { monthKeys, periodFor, prevCycle, spanFor, startOfMonth } from './voicePeriode.js'
import { describeChange, MONTHS, pctChange, rp, say, spendIn, sumKind } from './voiceDasar.js'

export function largestAnswer(raw, n, data, today) {
  const { txs, categories } = data
  const period = spanFor(raw, data, today)
  const inPeriod = txs.filter((t) => t.kind === 'pengeluaran' && period.test(t.occurred_on))
  const total = inPeriod.reduce((s, t) => s + Number(t.amount), 0)
  if (!total) {
    return {
      title: 'Kategori terbesar',
      value: 'Belum ada',
      detail: `Belum ada pengeluaran · ${period.label}`,
      speak: 'Belum ada pengeluaran',
      follow: { type: 'category' },
    }
  }
  const by = {}
  for (const t of inPeriod) by[t.category_id] = (by[t.category_id] ?? 0) + Number(t.amount)
  const [id, amount] = Object.entries(by).sort((a, b) => b[1] - a[1])[0]
  const name = categories.find((c) => c.id === id)?.name ?? 'Tanpa kategori'
  const share = Math.round((amount / total) * 100)
  return {
    title: `Kategori terbesar · ${name}`,
    value: rp(amount),
    detail: `${share}% dari ${rp(total)} · ${period.label}`,
    speak: `Kategori terbesar ${name}, ${say(amount)}, ${share} persen dari pengeluaran ${period.phrase ?? period.label}`,
    follow: { type: 'category' },
  }
}
/* Jumlah baris rincian: "3 kategori", "top 5 dompet", atau bawaan 3. */
function topLimit(n) {
  const m = /(?:top|teratas)\s+(\d{1,2})/.exec(n) || /(\d{1,2})\s+(?:kategori|dompet|wallet)/.exec(n)
  return m ? Math.max(2, Math.min(10, Number(m[1]))) : 3
}
export function categoryBreakdown(raw, n, data, today) {
  const listCue = /(rincian|breakdown|top|teratas|peringkat|per kategori|tiap kategori|\d{1,2} kategori)/.test(n)
  if (!listCue) return null
  if (!/(kategori|pengeluaran|belanja|spending|pemasukan|pendapatan|income)/.test(n)) return null
  if (/(^| )(dompet|wallet|rekening|akun)( |$)/.test(n)) return null

  const income = /(pemasukan|pendapatan|income)/.test(n)
  const kind = income ? 'pemasukan' : 'pengeluaran'
  const noun = income ? 'pemasukan' : 'pengeluaran'
  const period = spanFor(raw, data, today)
  const rows = data.txs.filter((t) => t.kind === kind && period.test(t.occurred_on))
  const total = rows.reduce((s, t) => s + (Number(t.amount) || 0), 0)
  if (!total) {
    return {
      title: 'Rincian kategori',
      value: 'Belum ada',
      detail: `Belum ada ${noun} · ${period.label}`,
      speak: `Belum ada ${noun}`,
      follow: { type: 'category' },
    }
  }
  const catName = Object.fromEntries(data.categories.map((c) => [c.id, c.name]))
  const by = {}
  for (const t of rows) by[t.category_id] = (by[t.category_id] ?? 0) + (Number(t.amount) || 0)
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, topLimit(n))
  const label = (id) => catName[id] ?? 'Tanpa kategori'
  return {
    title: `Rincian kategori ${noun}`,
    value: rp(total),
    detail: `${top.map(([id, amount]) => `${label(id)} ${rp(amount)}`).join(' · ')} · ${period.label}`,
    speak: `${noun[0].toUpperCase() + noun.slice(1)} ${period.phrase ?? period.label}: ${top.map(([id, amount]) => `${label(id)} ${say(amount)}`).join(', ')}`,
    follow: { type: 'category' },
  }
}
export function walletBreakdown(raw, n, data, today) {
  if (!/(^| )(dompet|wallet|rekening|akun)( |$)/.test(n)) return null
  /* "wallet mana yang saldonya paling banyak" soal saldo, bukan pengeluaran. */
  if (/(^| )(saldo|saldonya|uang|isinya|sisa)( |$)/.test(n)) return null
  if (!/(rincian|breakdown|per|tiap|terbesar|paling banyak|top|teratas)/.test(n)) return null

  const income = /(pemasukan|pendapatan|income)/.test(n)
  const kind = income ? 'pemasukan' : 'pengeluaran'
  const noun = income ? 'pemasukan' : 'pengeluaran'
  const period = spanFor(raw, data, today)
  const rows = data.txs.filter((t) => t.kind === kind && period.test(t.occurred_on))
  const total = rows.reduce((s, t) => s + (Number(t.amount) || 0), 0)
  if (!total) {
    return {
      title: 'Rincian dompet',
      value: 'Belum ada',
      detail: `Belum ada ${noun} · ${period.label}`,
      speak: `Belum ada ${noun}`,
      follow: { type: 'expense', kind },
    }
  }
  const accName = Object.fromEntries(data.accounts.map((a) => [a.id, a.name]))
  const by = {}
  for (const t of rows) by[t.account_id] = (by[t.account_id] ?? 0) + (Number(t.amount) || 0)
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, topLimit(n))
  const label = (id) => accName[id] ?? 'Dompet lain'
  return {
    title: `Rincian dompet ${noun}`,
    value: rp(total),
    detail: `${top.map(([id, amount]) => `${label(id)} ${rp(amount)}`).join(' · ')} · ${period.label}`,
    speak: `${noun[0].toUpperCase() + noun.slice(1)} ${period.phrase ?? period.label}: ${top.map(([id, amount]) => `${label(id)} ${say(amount)}`).join(', ')}`,
    follow: { type: 'expense', kind },
  }
}
export function flowAnswer(raw, n, data, today) {
  const period = spanFor(raw, data, today)
  let masuk = 0
  let keluar = 0
  for (const t of data.txs) {
    if (!period.test(t.occurred_on)) continue
    if (t.kind === 'pemasukan') masuk += Number(t.amount) || 0
    else if (t.kind === 'pengeluaran') keluar += Number(t.amount) || 0
  }
  const net = masuk - keluar
  return {
    title: 'Pemasukan & pengeluaran',
    caption: net === 0 ? 'Seimbang' : net > 0 ? 'Surplus' : 'Defisit',
    value: rp(Math.abs(net)),
    detail: `Masuk ${rp(masuk)} · Keluar ${rp(keluar)} · ${period.label}`,
    speak: `Pemasukan ${say(masuk)}, pengeluaran ${say(keluar)}, ${net >= 0 ? 'surplus' : 'defisit'} ${say(Math.abs(net))}`,
    bars: [
      { label: 'Masuk', amount: masuk, text: rp(masuk) },
      { label: 'Keluar', amount: keluar, text: rp(keluar), strong: true },
    ],
    follow: { type: 'compare' },
  }
}
export function trendAnswer(raw, n, data, today) {
  const income = /(pemasukan|pendapatan|income)/.test(n)
  const kind = income ? 'pemasukan' : 'pengeluaran'
  const noun = income ? 'pemasukan' : 'pengeluaran'
  const p = periodFor(raw, data, today)
  const from = p.test ? p.from : startOfMonth(today, -2)
  const to = p.test ? p.to : today
  const label = p.test ? (p.phrase ?? p.label) : '3 bulan terakhir'
  const keys = from && to ? monthKeys(from, to) : []
  const by = Object.fromEntries(keys.map((k) => [k, 0]))
  for (const t of data.txs) {
    if (t.kind !== kind) continue
    const k = String(t.occurred_on).slice(0, 7)
    if (k in by) by[k] += Number(t.amount) || 0
  }
  const total = Object.values(by).reduce((s, v) => s + v, 0)
  const shown = keys.slice(-6)
  const last = keys.length ? by[keys[keys.length - 1]] : 0
  const prev = keys.length > 1 ? by[keys[keys.length - 2]] : 0
  const dir = keys.length > 1 ? (last > prev ? 'naik' : last < prev ? 'turun' : 'stabil') : ''
  return {
    title: `Tren ${noun}`,
    value: rp(total),
    detail: `${shown.map((k) => `${MONTHS[+k.slice(5, 7) - 1]} ${rp(by[k])}`).join(' · ')} · ${label}`,
    speak: `Tren ${noun} ${label}, total ${say(total)}${dir ? `, bulan terakhir ${dir}` : ''}`,
    follow: { type: 'expense', kind },
  }
}
export function compareAnswer({ txs, payday, cycle }) {
  const cur = spendIn(txs, cycle)
  const prev = spendIn(txs, prevCycle(payday, cycle))
  const p = pctChange(cur.total, prev.total)
  const sign = p === null ? '' : ` (${p > 0 ? '+' : ''}${p}%)`
  return {
    title: 'Pengeluaran bulan ini',
    value: rp(cur.total),
    detail: `Bulan lalu ${rp(prev.total)}${sign} · ${cycle.label}`,
    speak: `Pengeluaran bulan ini ${say(cur.total)}, ${describeChange(p)}`,
    /* Dua batang pembanding di kartu jawaban (lebar relatif terhadap yang terbesar). */
    bars: [
      { label: 'Bulan lalu', amount: prev.total, text: rp(prev.total) },
      { label: 'Bulan ini', amount: cur.total, text: rp(cur.total), strong: true },
    ],
    follow: { type: 'compare' },
  }
}
export function expenseAnswer(raw, n, data, today) {
  const income = /(pemasukan|pendapatan|income)/.test(n)
  const kind = income ? 'pemasukan' : 'pengeluaran'
  const noun = income ? 'Pemasukan' : 'Pengeluaran'
  const period = spanFor(raw, data, today)
  const { total, count } = sumKind(data.txs, period, kind)
  const label = period.phrase ?? period.label
  return {
    title: `${noun} ${label}`,
    value: rp(total),
    detail: `${count} transaksi · ${period.label}`,
    speak: `${noun} ${label} ${say(total)} dari ${count} transaksi`,
    follow: { type: 'expense', kind },
  }
}
