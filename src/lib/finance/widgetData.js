/* Data murni untuk enam widget Ringkasan gaya One UI: Tagihan mendatang, Kategori teratas,
   Pengeluaran bulan ini, Minggu ini, Investasi, dan Rajin mencatat. Tanpa React dan tanpa
   jam sendiri: tanggal hari ini selalu datang dari pemanggil ('YYYY-MM-DD', lihat `todayKey`
   di Dashboard). Komponennya di components/ringkasan/Tiles.jsx hanya menggambar.

   Aturan umum: hanya `pengeluaran` yang dihitung sebagai uang keluar; transfer antar wallet
   tidak (sama dengan harian.js dan cashflow.js). "Bulan" = bulan kalender, bukan siklus gajian. */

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
    if (d?.type !== 'hutang' || d.status === 'paid' || !within(d.due_date)) continue
    list.push({ key: 'd-' + d.id, date: d.due_date, name: `Bayar ${d.contact_name || 'hutang'}`, amount: num(d.remaining) })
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
