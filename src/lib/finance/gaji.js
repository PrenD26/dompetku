/* Tawaran jadwal gaji dan tagihan dari riwayat (docs/peningkatan-kualitas.md, fase 3).

   Prakiraan arus kas tidak mengarang pemasukan: ia hanya memakai jadwal berulang. Pengguna yang sudah bertahun-tahun
   mencatat gaji (atau tagihan tetap) tetapi belum membuat jadwalnya tidak punya pemasukan/pengeluaran terjadwal.
   Fungsi ini mencari transaksi satu jenis yang jelas berulang di riwayat dan menyusun isian jadwalnya; pengguna
   tetap yang memutuskan menyimpannya.

   Satu kelompok dianggap jadwal bila:
   - transaksi satu jenis (pemasukan atau pengeluaran) dengan keterangan serupa (atau, tanpa keterangan, kategori yang sama);
   - sedikitnya 3 tanggal berbeda dalam 400 hari terakhir (nominal sehari dijumlahkan);
   - jarak antar tanggalnya rapi: mingguan, dua mingguan, bulanan, atau kuartalan;
   - nominalnya stabil (lembur dan potongan masih wajar: dalam 25% dari median);
   - yang terakhir belum lebih dari satu setengah kali jaraknya (kalau tidak, gajinya sudah berhenti).
   Dari kelompok yang lolos, dipilih yang setara per bulannya terbesar. Untuk pemasukan, bila sudah ada jadwal
   pemasukan aktif yang setara (70% atau lebih), tidak ada tawaran; untuk pengeluaran, cukup jadwal aktif dengan
   merchant/kategori yang sama. */

import { merchantKey } from './rules.js'
import { alignDue, FREQS, nextDate, perMonth } from './recurring.js'

const DAY = 86400000
const WINDOW_DAYS = 400
const MIN_DATES = 3

const ymd = (d) => d.toLocaleDateString('en-CA')
const parse = (s) => {
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / DAY)
const num = (v) => Number(v) || 0

function median(values) {
  const list = [...values].sort((a, b) => a - b)
  if (!list.length) return 0
  const mid = Math.floor(list.length / 2)
  return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2
}

function mostCommon(values) {
  const count = new Map()
  for (const v of values) if (v) count.set(v, (count.get(v) ?? 0) + 1)
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

/* Jarak tengah (hari) → frekuensi, toleransi hari, dan batas "sudah berhenti". */
const BANDS = [
  { freq: 'mingguan', from: 6, to: 8, tol: 1, stale: 14 },
  { freq: 'dua_mingguan', from: 13, to: 15, tol: 2, stale: 28 },
  { freq: 'bulanan', from: 27, to: 33, tol: 4, stale: 46 },
  { freq: 'kuartalan', from: 85, to: 96, tol: 7, stale: 135 },
]

function judge(dates, amounts, today) {
  if (dates.length < MIN_DATES) return null
  const gaps = []
  for (let i = 1; i < dates.length; i++) gaps.push(diffDays(dates[i - 1], dates[i]))
  const mid = median(gaps)
  const band = BANDS.find((b) => mid >= b.from && mid <= b.to)
  if (!band) return null

  const regular = gaps.filter((g) => Math.abs(g - mid) <= band.tol).length
  if (regular < Math.max(2, Math.ceil(gaps.length * 0.75))) return null

  const base = median(amounts)
  if (!(base > 0)) return null
  const stable = amounts.filter((a) => Math.abs(a - base) <= base * 0.25).length
  if (stable < Math.max(2, Math.ceil(amounts.length * 0.75))) return null

  if (diffDays(dates[dates.length - 1], today) > band.stale) return null
  return { freq: band.freq, amount: Math.round(base) }
}

/* Kunci jadwal berulang untuk membandingkan dengan kelompok transaksi (cermin `key` di bawah). */
const scheduleKey = (r) => merchantKey(r?.note) || (r?.category_id ? `kategori:${r.category_id}` : '')

/** Satu tawaran jadwal untuk jenis transaksi tertentu (`pemasukan` = gaji, `pengeluaran` = tagihan),
    atau null. `now` disuntikkan supaya tes tidak bergantung jam. */
export function detectJadwal({ txs = [], recurring = [], kind = 'pemasukan' } = {}, now = new Date()) {
  const today = ymd(now)
  const since = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - WINDOW_DAYS))

  const groups = new Map()
  for (const t of txs) {
    if (t?.kind !== kind || !(num(t.amount) > 0) || !t.occurred_on) continue
    if (t.occurred_on < since || t.occurred_on > today) continue
    const key = merchantKey(t.note) || (t.category_id ? `kategori:${t.category_id}` : '')
    if (!key) continue
    let g = groups.get(key)
    if (!g) groups.set(key, (g = { key, byDate: new Map(), notes: [], accounts: [], categories: [] }))
    g.byDate.set(t.occurred_on, num(g.byDate.get(t.occurred_on)) + num(t.amount))
    if (t.note) g.notes.push(String(t.note).trim())
    g.accounts.push(t.account_id)
    g.categories.push(t.category_id)
  }

  const active = recurring.filter((r) => r?.active !== false && r?.kind === kind && num(r.amount) > 0)
  /* Pemasukan: cukup satu jadwal sebanding (seperti gaji). Pengeluaran: jadwal dengan merchant/kategori
     yang sama saja yang menutupi tagihan itu, supaya satu jadwal lain tidak menyembunyikan semua saran. */
  const existing = kind === 'pemasukan'
    ? active.reduce((s, r) => s + perMonth(r), 0)
    : active.map(scheduleKey).filter(Boolean)

  let best = null
  for (const g of groups.values()) {
    if (kind === 'pengeluaran' && existing.includes(g.key)) continue
    const dates = [...g.byDate.keys()].sort()
    const verdict = judge(dates, dates.map((d) => g.byDate.get(d)), today)
    if (!verdict) continue
    const draft = { freq: verdict.freq, interval: 1, amount: verdict.amount }
    const monthly = perMonth(draft)
    if (!best || monthly > best.monthly) best = { g, dates, draft, monthly }
  }
  if (!best || (kind === 'pemasukan' && existing > 0 && existing >= best.monthly * 0.7)) return null

  const { g, dates, draft } = best
  /* Tanggal dasar bulanan = tanggal tengah; mingguan dan seterusnya ikut kejadian terakhir. */
  const day = Math.round(median(dates.map((d) => Number(d.slice(8, 10)))))
  const last = dates[dates.length - 1]
  const rec = { freq: draft.freq, interval: 1, day_of_month: day, next_due: last, amount: draft.amount }
  const next = alignDue(nextDate(last, rec), rec, now)

  return {
    key: g.key,
    kind,
    note: mostCommon(g.notes) ?? null,
    amount: draft.amount,
    freq: draft.freq,
    interval: 1,
    day_of_month: FREQS[draft.freq].days ? Number(next.slice(8, 10)) : day,
    next_due: next,
    account_id: mostCommon(g.accounts),
    category_id: mostCommon(g.categories),
    count: dates.length,
    monthly: best.monthly,
  }
}

/** Satu tawaran jadwal gaji, atau null. `now` disuntikkan supaya tes tidak bergantung jam. */
export function detectSalary({ txs = [], recurring = [] } = {}, now = new Date()) {
  return detectJadwal({ txs, recurring, kind: 'pemasukan' }, now)
}
