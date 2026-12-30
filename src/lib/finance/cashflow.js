/* Perkiraan saldo sampai akhir siklus anggaran.

   Tiga aliran yang sengaja TIDAK saling tumpang tindih, karena menghitung
   pengeluaran yang sama dua kali membuat angkanya terlihat lebih buruk daripada
   kenyataan:

   1. terjadwal - transaksi berulang (dua arah, semua frekuensi: mingguan
      sampai tahunan), hutang (cicilan bulanan bila ada jadwal, selain itu seluruh
      sisa pokok + bunga pada tanggal jatuh tempo), dan tagihan
      paylater yang tanggal bayarnya diisi (`paylater` = hasil `paylaterDue`).
      Jadwal yang dijeda tidak ikut;
   2. anggaran  - sisa anggaran kategori yang TIDAK punya jadwal berulang,
      dibagi rata sampai akhir siklus;
   3. kebiasaan - median belanja harian kategori yang tidak punya jadwal
      berulang DAN tidak punya baris anggaran.

   Kategori yang punya jadwal berulang dikeluarkan dari (2) dan (3); kategori
   yang punya anggaran dikeluarkan dari (3). Kalau tidak, sewa bulanan akan
   dihitung sebagai tagihan sekaligus sebagai kebiasaan belanja.

   Hasilnya perkiraan, bukan jaminan: transfer antar wallet tidak dihitung
   karena hanya memindahkan uang (net nol) terhadap total saldo.

   Pemasukan hanya datang dari jadwal berulang; prakiraan tidak mengarang gaji.
   Bila belum ada jadwal pemasukan, atau kebiasaan belanja belum terbaca, hasilnya
   membawa `notes` ('tanpa-pemasukan', 'tanpa-kebiasaan') supaya layar bisa
   mengatakannya dengan jelas.

   `horizon` (opsional, dipakai layar "Arus ke depan") memanjangkan perkiraan melewati akhir siklus supaya
   gajian dan tagihan sesudahnya ikut terlihat. Sesudah akhir siklus, anggaran dihitung utuh lagi (siklus
   baru). Angka untuk siklus berjalan tetap tersedia: `endCycle`, `scheduledCycle`, `lowCycle`. */

import { cycleFor } from './budget.js'
import { scheduleOf } from './recurring.js'
import { installmentEvents, installmentOn, isUncollectible, owed } from './debts.js'

const DAY = 86400000
const ymd = (d) => d.toLocaleDateString('en-CA')
const parse = (s) => new Date(s + 'T00:00:00')
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / DAY)
const num = (v) => Number(v) || 0

function median(values) {
  const list = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b)
  if (list.length === 0) return 0
  const mid = Math.floor(list.length / 2)
  return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2
}

function cyclesBefore(cycle, paydayDay, count) {
  const out = []
  let cursor = parse(cycle.start)
  for (let i = 0; i < count; i++) {
    const prevDay = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1)
    const c = cycleFor(paydayDay, prevDay)
    out.push(c)
    cursor = parse(c.start)
  }
  return out
}

export function forecast(input = {}, now = new Date()) {
  const {
    balance = 0, recurring = [], debts = [], budgets = [], spent = {},
    txs = [], cycle = null, paydayDay = null, paylater = [], horizon = '',
  } = input
  const empty = { enough: false, notes: [], start: 0, endTypical: 0, endScheduled: 0, low: 0, lowDate: '', variablePerDay: 0, budgetPerDay: 0, until: '', series: [], events: [] }
  if (!cycle?.end) return empty

  const today = ymd(now)
  if (diffDays(today, cycle.end) < 0) return empty
  const until = horizon > cycle.end ? horizon : cycle.end

  const start = num(balance)
  const days = Math.max(1, diffDays(today, until) + 1)

  /* Jadwal yang dijeda (`active === false`) tidak ikut; baris tanpa kolom `active` dianggap aktif. */
  const live = recurring.filter((r) => r.active !== false)
  const expenseSchedules = live.filter((r) => r.kind === 'pengeluaran')
  const recurringCats = new Set(expenseSchedules.map((r) => r.category_id).filter(Boolean))
  const budgetCats = new Set(budgets.map((b) => b.category_id))

  /* Aliran 2 - sisa anggaran kategori tanpa jadwal berulang. */
  const budgetLeft = budgets
    .filter((b) => b.category_id && !recurringCats.has(b.category_id))
    .reduce((s, b) => s + Math.max(0, num(b.amount) - num(spent[b.category_id])), 0)

  /* Aliran 3 - kebiasaan belanja harian. Hanya kategori yang tidak punya
     jadwal dan tidak punya anggaran; transaksi tanpa kategori ikut dihitung
     karena tidak ada anggaran yang menaunginya. */
  const habit = (t) => !t.category_id || (!recurringCats.has(t.category_id) && !budgetCats.has(t.category_id))
  const history = cyclesBefore(cycle, paydayDay, 3)
  const daily = []
  for (const c of history) {
    const span = Math.max(1, diffDays(c.start, c.end) + 1)
    let sum = 0
    for (const t of txs) {
      if (t.kind === 'pengeluaran' && c.inCycle(t.occurred_on) && habit(t)) sum += num(t.amount)
    }
    if (sum > 0) daily.push(sum / span)
  }
  const variablePerDay = daily.length >= 2 ? Math.round(median(daily)) : 0
  const cycleDaysLeft = Math.max(1, diffDays(today, cycle.end) + 1)
  const budgetPerDay = Math.round(budgetLeft / cycleDaysLeft)
  /* Laju anggaran untuk hari-hari sesudah siklus ini (hanya bila `horizon` dipakai). */
  const budgetFull = budgets
    .filter((b) => b.category_id && !recurringCats.has(b.category_id))
    .reduce((s, b) => s + num(b.amount), 0)
  const nextPerDay = Math.round(budgetFull / Math.max(1, diffDays(cycle.start, cycle.end) + 1))

  const events = []
  for (const r of live) {
    if (!r.kind || !(num(r.amount) > 0)) continue
    for (const sched of scheduleOf(r, today, until)) {
      events.push({
        id: `${r.id}:${sched.date}`,
        date: sched.date,
        label: r.note || (r.kind === 'pemasukan' ? 'Pemasukan berulang' : 'Tagihan berulang'),
        amount: num(r.amount),
        kind: r.kind === 'pemasukan' ? 'masuk' : 'keluar',
        overdue: sched.overdue,
      })
    }
  }

  /* Hutang dengan jadwal cicilan: satu kejadian per cicilan di siklus ini, jumlahnya dijepit ke sisa yang harus
     dibayar. Tanpa jadwal: seluruh sisa (pokok + bunga) pada tanggal jatuh tempo; yang sudah lewat dianggap dibayar
     hari ini supaya prediksi tidak terlihat lebih longgar. */
  for (const d of debts) {
    if (d.type !== 'hutang' || d.status === 'paid' || isUncollectible(d)) continue
    if (installmentOn(d)) {
      for (const e of installmentEvents(d, today, until, now)) {
        events.push({
          id: `debt:${d.id}:${e.date}`,
          date: e.date,
          label: `Cicilan ${d.contact_name || 'hutang'}`,
          amount: e.amount,
          kind: 'keluar',
          overdue: e.overdue,
        })
      }
      continue
    }
    const left = owed(d, now)
    if (!(left > 0) || !d.due_date) continue
    const date = d.due_date < today ? today : d.due_date
    if (date > until) continue
    events.push({
      id: `debt:${d.id}`,
      date,
      label: `Bayar ${d.contact_name || 'hutang'}`,
      amount: left,
      kind: 'keluar',
      overdue: d.due_date < today,
    })
  }

  /* Tagihan paylater dibayar dari uang yang dipegang pada tanggal jatuh tempo. Belanjanya sendiri sudah terjadi dan
     tidak mengurangi `balance` (tagihan tidak ikut uang yang dipegang), jadi tidak terhitung ganda. */
  for (const p of paylater) {
    if (!(num(p.amount) > 0) || !p.date || p.date < today || p.date > until) continue
    events.push({
      id: `paylater:${p.id}:${p.date}`,
      date: p.date,
      label: `Tagihan ${p.name || 'paylater'}`,
      amount: num(p.amount),
      kind: 'keluar',
      overdue: false,
    })
  }

  const perDate = {}
  for (const e of events) perDate[e.date] = num(perDate[e.date]) + (e.kind === 'masuk' ? e.amount : -e.amount)

  const series = []
  let scheduled = start
  let typical = start
  let low = start
  let lowDate = today
  let endCycle = start
  let scheduledCycle = start
  let lowCycle = start
  let lowCycleDate = today
  const base = parse(today).getTime()
  for (let i = 0; i < days; i++) {
    const date = ymd(new Date(base + i * DAY))
    const delta = num(perDate[date])
    scheduled += delta
    typical += delta - (date > cycle.end ? nextPerDay : budgetPerDay) - variablePerDay
    series.push({ date, scheduled: Math.round(scheduled), typical: Math.round(typical) })
    if (typical < low) { low = typical; lowDate = date }
    if (date <= cycle.end) {
      endCycle = typical
      scheduledCycle = scheduled
      if (typical < lowCycle) { lowCycle = typical; lowCycleDate = date }
    }
  }

  const enough = events.length > 0 || variablePerDay > 0 || budgetLeft > 0

  const notes = []
  if (!live.some((r) => r.kind === 'pemasukan' && num(r.amount) > 0)) notes.push('tanpa-pemasukan')
  if (variablePerDay === 0) notes.push('tanpa-kebiasaan')

  return {
    enough,
    notes,
    start,
    endTypical: Math.round(typical),
    endScheduled: Math.round(scheduled),
    low: Math.round(low),
    lowDate,
    cycleEnd: cycle.end,
    endCycle: Math.round(endCycle),
    scheduledCycle: Math.round(scheduledCycle),
    lowCycle: Math.round(lowCycle),
    lowCycleDate,
    payday: num(paydayDay) > 1,
    variablePerDay,
    budgetPerDay,
    until,
    days,
    series,
    events: events.sort((a, b) => a.date.localeCompare(b.date)),
  }
}
