/* Data murni untuk enam widget Ringkasan gaya One UI: Tagihan mendatang, Kategori teratas,
   Pengeluaran bulan ini, Minggu ini, Investasi, dan Rajin mencatat. Tanpa React dan tanpa
   jam sendiri: tanggal hari ini selalu datang dari pemanggil ('YYYY-MM-DD', lihat `todayKey`
   di Dashboard). Komponennya di components/ringkasan/Tiles.jsx hanya menggambar.

   Aturan umum: hanya `pengeluaran` yang dihitung sebagai uang keluar; transfer antar wallet
   tidak (sama dengan harian.js dan cashflow.js). "Bulan" = bulan kalender, bukan siklus gajian. */

import { perMonth } from './recurring.js'
import { dueAmount, dueOf, installmentOn } from './debts.js'

const num = (v) => Number(v) || 0
const parse = (s) => new Date(s + 'T00:00:00')
const ymd = (d) => d.toLocaleDateString('en-CA')

export const addDays = (day, n) => {
  const d = parse(day)
  return ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n))
}

/* ---- Tagihan mendatang ---------------------------------------------------------------
   Jadwal berulang berjenis pengeluaran yang aktif dan hutang yang harus dibayar, jatuh tempo
   SETELAH hari ini sampai `days` hari ke depan. Yang jatuh tempo hari ini atau sudah lewat
   sudah tampil di kartu "Hari ini" (perlu ditindak), jadi tidak diulang di sini.
   `items` terurut tanggal, dipotong `limit`; `total` dan `count` mencakup semuanya. */
export function upcomingBills({ recurring = [], debts = [], catName = {}, today, days = 14, limit = 3 }) {
  const until = addDays(today, days)
  const within = (d) => !!d && d > today && d <= until
  const list = []
  for (const r of recurring) {
    if (!r?.active || r.kind !== 'pengeluaran' || !within(r.next_due)) continue
    list.push({ key: 'r-' + r.id, date: r.next_due, name: r.note || catName[r.category_id] || 'Tagihan', amount: num(r.amount) })
  }
  for (const d of debts) {
    const date = dueOf(d)
    if (d?.type !== 'hutang' || d.status === 'paid' || !within(date)) continue
    list.push({ key: 'd-' + d.id, date, name: `${installmentOn(d) ? 'Cicilan' : 'Bayar'} ${d.contact_name || 'hutang'}`, amount: dueAmount(d) })
  }
  list.sort((a, b) => a.date.localeCompare(b.date))
  const soon = addDays(today, 3)
  return {
    items: list.slice(0, limit).map((x) => ({ ...x, day: Number(x.date.slice(8, 10)), soon: x.date <= soon })),
    total: list.reduce((s, x) => s + x.amount, 0),
    count: list.length,
    days,
  }
}

/* ---- Pengeluaran bulan ini -----------------------------------------------------------
   Bulan ini sampai hari ini dibanding bulan lalu pada rentang tanggal yang sama (tanggal 1
   sampai tanggal hari ini; bulan lalu yang lebih pendek dipotong), supaya tidak menghitung
   "naik" atau "turun" hanya karena bulan ini belum selesai. `pct` null bila bulan lalu 0. */
export function monthSpend(txs = [], today) {
  const [y, m, d] = today.split('-').map(Number)
  const prev = new Date(y, m - 2, 1)
  const prefix = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
  const thisKey = `${y}-${String(m).padStart(2, '0')}`
  const prevKey = prefix(prev)
  const prevLast = new Date(y, m - 1, 0).getDate()
  const cut = Math.min(d, prevLast)
  let now = 0
  let before = 0
  for (const t of txs) {
    if (t?.kind !== 'pengeluaran' || !t.occurred_on) continue
    const day = Number(t.occurred_on.slice(8, 10))
    const key = t.occurred_on.slice(0, 7)
    if (key === thisKey && day <= d) now += num(t.amount)
    else if (key === prevKey && day <= cut) before += num(t.amount)
  }
  return { now, before, pct: before > 0 ? Math.round(((now - before) / before) * 100) : null }
}

/* ---- Kategori teratas ----------------------------------------------------------------
   Tiga kategori terbesar bulan ini beserta persen dari seluruh pengeluaran bulan ini; `rest`
   = persen sisanya (untuk potongan kosong di cincin). Tanpa kategori diberi nama sendiri. */
export function topCategories(txs = [], today, names = {}) {
  const month = today.slice(0, 7)
  const by = new Map()
  let total = 0
  for (const t of txs) {
    if (t?.kind !== 'pengeluaran' || !t.occurred_on?.startsWith(month) || t.occurred_on > today) continue
    const id = t.category_id ?? ''
    by.set(id, (by.get(id) ?? 0) + num(t.amount))
    total += num(t.amount)
  }
  if (total <= 0) return { total: 0, top: [], rest: 0 }
  const top = [...by]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, amount]) => ({ id, name: names[id] || 'Tanpa kategori', amount, pct: Math.round((amount / total) * 100) }))
  const used = top.reduce((s, c) => s + c.amount, 0)
  return { total, top, rest: Math.max(0, 100 - Math.round((used / total) * 100)) }
}

/* ---- Minggu ini -----------------------------------------------------------------------
   Senin sampai Minggu pada pekan hari ini. Hari yang belum tiba `future`. Rata-rata dihitung
   dari hari yang sudah berjalan (termasuk hari ini), bukan dibagi tujuh. */
export const WEEK_LABELS = ['S', 'S', 'R', 'K', 'J', 'S', 'M']

export function weekBars(txs = [], today) {
  const at = (parse(today).getDay() + 6) % 7 // Senin = 0
  const start = addDays(today, -at)
  const days = WEEK_LABELS.map((label, i) => ({ label, date: addDays(start, i), total: 0, future: i > at, today: i === at }))
  const idx = new Map(days.map((d, i) => [d.date, i]))
  for (const t of txs) {
    if (t?.kind !== 'pengeluaran') continue
    const i = idx.get(t.occurred_on)
    if (i != null) days[i].total += num(t.amount)
  }
  const total = days.reduce((s, d) => s + d.total, 0)
  return { days, total, avg: total / (at + 1) }
}

/* ---- Rajin mencatat -------------------------------------------------------------------
   Hari berturut-turut yang punya minimal satu catatan (jenis apa pun). Hari ini yang belum
   dicatat tidak memutus rentetan: hitungannya berhenti di kemarin sampai hari ini dicatat.
   `last7` = tujuh hari terakhir berakhir hari ini, terlama dulu. */
export function noteStreak(txs = [], today) {
  const set = new Set()
  for (const t of txs) if (t?.occurred_on) set.add(t.occurred_on)
  const loggedToday = set.has(today)
  let count = 0
  for (let day = loggedToday ? today : addDays(today, -1); set.has(day) && count < 3650; day = addDays(day, -1)) count += 1
  return { count, loggedToday, last7: Array.from({ length: 7 }, (_, i) => set.has(addDays(today, i - 6))) }
}

/* ---- Investasi ------------------------------------------------------------------------
   Deret nilai investasi dari snapshot harian + nilai hidup hari ini (menggantikan snapshot hari
   ini bila ada), paling banyak `n` titik. Perubahan = nilai hidup dibanding snapshot terakhir
   SEBELUM hari ini: `fromDay` memberi tahu pembanding itu kemarin (`daily`) atau lebih lama. */
export function investTrend(snapshots = [], live, today, n = 8) {
  const rows = snapshots.filter((s) => s?.day && s.day < today).sort((a, b) => a.day.localeCompare(b.day))
  const series = [...rows.map((s) => num(s.investasi)), num(live)].slice(-n)
  const prev = rows.at(-1)
  const base = prev ? num(prev.investasi) : 0
  return {
    series,
    change: prev && base > 0 ? { pct: ((num(live) - base) / base) * 100, fromDay: prev.day, daily: prev.day === addDays(today, -1) } : null,
  }
}

/* ---- Jatah harian ---------------------------------------------------------------------
   Dari `safeToSpend` (lib/finance/budget.js): sisa anggaran dibagi hari tersisa. Status dinilai
   dari jatah per hari DIBANDING jatah awal siklus (anggaran / lama siklus): masih >= 75% = aman,
   di bawahnya hati-hati, sisa anggaran habis = lewat. `leftPct` = sisa anggaran dari total (bilah). */
export function dailyAllowance(safe, cycle) {
  if (!safe || !(safe.limit > 0)) return null
  const total = cycle?.start && cycle?.end ? Math.max(1, Math.round((parse(cycle.end) - parse(cycle.start)) / 864e5) + 1) : 30
  const base = safe.limit / total
  const status = safe.over || safe.perDay <= 0 ? 'over' : safe.perDay >= base * 0.75 ? 'ok' : 'warn'
  return {
    perDay: safe.perDay,
    left: safe.left,
    days: safe.days,
    status,
    leftPct: Math.max(0, Math.min(100, Math.round((safe.left / safe.limit) * 100))),
  }
}

/* ---- Catat cepat ----------------------------------------------------------------------
   Pengeluaran yang sering diulang dalam 90 hari terakhir (nama + nominal yang sama, minimal dua
   kali). Nama = catatan, atau nama kategori bila catatan kosong. Satu entri per nama (yang paling
   sering, lalu yang terbaru). Kategori dan wallet diambil dari catatan terbaru entri itu. */
export function quickEntries(txs = [], today, names = {}, { days = 90, limit = 4 } = {}) {
  const from = addDays(today, -days)
  const map = new Map()
  for (const t of txs) {
    if (t?.kind !== 'pengeluaran' || !t.occurred_on || t.occurred_on <= from || t.occurred_on > today) continue
    const amount = num(t.amount)
    const note = String(t.note ?? '').trim()
    const label = note || names[t.category_id] || ''
    if (amount <= 0 || !label) continue
    const key = `${label.toLowerCase()}|${amount}`
    const e = map.get(key) ?? { label, note, amount, categoryId: '', accountId: '', count: 0, last: '' }
    e.count += 1
    if (t.occurred_on >= e.last) { e.last = t.occurred_on; e.categoryId = t.category_id ?? ''; e.accountId = t.account_id ?? '' }
    map.set(key, e)
  }
  const seen = new Set()
  return [...map.values()]
    .filter((e) => e.count >= 2)
    .sort((a, b) => b.count - a.count || b.last.localeCompare(a.last))
    .filter((e) => { const k = e.label.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true })
    .slice(0, limit)
}

/* ---- Rasio menabung -------------------------------------------------------------------
   (masuk - keluar) / masuk pada siklus berjalan, dibanding siklus sebelumnya. `cycle` dan `prev`
   dari cycleFor. `pct` null bila belum ada pemasukan di siklus ini; `delta` (poin persen) null
   bila siklus lalu tidak punya pemasukan. Pemasukan yang belum masuk berarti widget tidak tampil. */
export function savingsRate(txs = [], cycle, prev) {
  const rate = (c) => {
    let masuk = 0
    let keluar = 0
    for (const t of txs) {
      if (!c?.inCycle?.(t?.occurred_on)) continue
      if (t.kind === 'pemasukan') masuk += num(t.amount)
      else if (t.kind === 'pengeluaran') keluar += num(t.amount)
    }
    return masuk > 0 ? Math.round(((masuk - keluar) / masuk) * 100) : null
  }
  const pct = rate(cycle)
  const before = rate(prev)
  return { pct, delta: pct != null && before != null ? pct - before : null }
}

/* ---- Langganan bulanan ----------------------------------------------------------------
   Jadwal berulang pengeluaran yang aktif. Jadwal bisa mingguan sampai tahunan (fase 3), jadi tiap
   nominal diubah ke setara per bulan (`perMonth`) sebelum diurutkan dan dijumlahkan. `items` = tiga terbesar. */
export function subscriptions(recurring = [], catName = {}, limit = 3) {
  const list = []
  for (const r of recurring) {
    if (!r?.active || r.kind !== 'pengeluaran' || !(num(r.amount) > 0)) continue
    list.push({ key: String(r.id), name: r.note || catName[r.category_id] || 'Langganan', amount: perMonth(r) })
  }
  list.sort((a, b) => b.amount - a.amount)
  return { items: list.slice(0, limit), total: list.reduce((s, x) => s + x.amount, 0), count: list.length }
}

/* ---- Hari paling boros ----------------------------------------------------------------
   Rata-rata pengeluaran per hari dalam sepekan (Senin = 0), dari `weeks` pekan terakhir sampai
   hari ini. Pembaginya jumlah kemunculan hari itu sejak pengeluaran pertama di rentang tersebut,
   jadi pengguna baru tidak terlihat hemat. Null bila pengeluaran masih terlalu sedikit
   (kurang dari lima hari berbeda). */
export const WEEKDAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

export function weekdaySpend(txs = [], today, weeks = 8) {
  const from = addDays(today, -(weeks * 7) + 1)
  const dow = (day) => (parse(day).getDay() + 6) % 7
  const totals = Array(7).fill(0)
  const spendDays = new Set()
  let first = ''
  for (const t of txs) {
    if (t?.kind !== 'pengeluaran' || !t.occurred_on || t.occurred_on < from || t.occurred_on > today) continue
    totals[dow(t.occurred_on)] += num(t.amount)
    spendDays.add(t.occurred_on)
    if (!first || t.occurred_on < first) first = t.occurred_on
  }
  if (spendDays.size < 5) return null
  const seen = Array(7).fill(0)
  for (let day = first; day <= today; day = addDays(day, 1)) seen[dow(day)] += 1
  const days = WEEK_LABELS.map((label, i) => ({ label, name: WEEKDAYS[i], total: seen[i] > 0 ? totals[i] / seen[i] : 0 }))
  const top = days.reduce((best, d, i) => (d.total > days[best].total ? i : best), 0)
  return days[top].total > 0 ? { days, top, name: days[top].name, avg: days[top].total } : null
}
