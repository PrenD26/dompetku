import assert from 'node:assert/strict'
import { upcomingBills, monthSpend, topCategories, weekBars, noteStreak, investTrend } from '../src/lib/finance/widgetData.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const out = (day, amount, category_id = 'a') => ({ kind: 'pengeluaran', occurred_on: day, amount, category_id })

check('tagihan: hanya setelah hari ini sampai 14 hari, pengeluaran aktif + hutang, total mencakup semuanya', () => {
  const r = upcomingBills({
    today: '2026-12-14',
    catName: { k: 'Kos' },
    recurring: [
      { id: 1, active: true, kind: 'pengeluaran', next_due: '2026-12-17', amount: 450000, note: 'Listrik' },
      { id: 2, active: true, kind: 'pengeluaran', next_due: '2026-12-14', amount: 9 }, // hari ini: sudah di kartu "Hari ini"
      { id: 3, active: false, kind: 'pengeluaran', next_due: '2026-12-18', amount: 9 },
      { id: 4, active: true, kind: 'pemasukan', next_due: '2026-12-18', amount: 9 },
      { id: 5, active: true, kind: 'pengeluaran', next_due: '2026-12-28', amount: 1200000, category_id: 'k' },
      { id: 6, active: true, kind: 'pengeluaran', next_due: '2026-12-29', amount: 9 }, // di luar 14 hari
    ],
    debts: [{ id: 7, type: 'hutang', status: 'open', due_date: '2026-12-20', remaining: 380000, contact_name: 'Budi' }, { id: 8, type: 'piutang', due_date: '2026-12-20', remaining: 9 }],
  })
  assert.deepEqual(r.items.map((x) => [x.day, x.name, x.soon]), [[17, 'Listrik', true], [20, 'Bayar Budi', false], [28, 'Kos', false]])
  assert.equal(r.total, 2030000)
  assert.equal(r.count, 3)
})

check('bulan ini dibanding rentang tanggal yang sama bulan lalu', () => {
  const m = monthSpend([out('2026-12-03', 3000), out('2026-12-10', 2260), out('2026-11-05', 2000), out('2026-11-12', 2900), out('2026-11-20', 9999)], '2026-12-14')
  assert.deepEqual(m, { now: 5260, before: 4900, pct: 7 })
  assert.equal(monthSpend([out('2026-12-03', 5)], '2026-12-14').pct, null)
})

check('kategori teratas: tiga besar, persen dari total bulan ini', () => {
  const c = topCategories([out('2026-12-02', 38, 'm'), out('2026-12-03', 21, 't'), out('2026-12-04', 17, 'b'), out('2026-12-05', 24, 'x'), out('2026-11-30', 999, 'z')], '2026-12-14', { m: 'Makan', t: 'Transport' })
  assert.deepEqual(c.top.map((x) => [x.name, x.pct]), [['Makan', 38], ['Tanpa kategori', 24], ['Transport', 21]])
  assert.equal(c.rest, 17)
  assert.equal(topCategories([], '2026-12-14').top.length, 0)
})

check('minggu ini: Senin sampai Minggu, hari depan ditandai, rata-rata dari hari berjalan', () => {
  const w = weekBars([out('2026-12-14', 300), out('2026-12-15', 100), out('2026-12-13', 999)], '2026-12-16') // Rabu
  assert.deepEqual(w.days.map((d) => d.date).slice(0, 2), ['2026-12-14', '2026-12-15'])
  assert.deepEqual(w.days.map((d) => d.future), [false, false, false, true, true, true, true])
  assert.equal(w.total, 400)
  assert.equal(Math.round(w.avg), 133)
})

check('rajin mencatat: hari ini yang belum dicatat tidak memutus rentetan', () => {
  const tx = (d) => ({ kind: 'pengeluaran', occurred_on: d, amount: 1 })
  const a = noteStreak([tx('2026-12-13'), tx('2026-12-12'), tx('2026-12-11'), tx('2026-12-09')], '2026-12-14')
  assert.deepEqual([a.count, a.loggedToday], [3, false])
  assert.deepEqual(a.last7, [false, true, false, true, true, true, false])
  assert.equal(noteStreak([tx('2026-12-14'), tx('2026-12-13')], '2026-12-14').count, 2)
  assert.equal(noteStreak([tx('2026-12-10')], '2026-12-14').count, 0)
})

check('investasi: perubahan dibanding snapshot terakhir sebelum hari ini', () => {
  const snaps = [{ day: '2026-12-12', investasi: 24000000 }, { day: '2026-12-13', investasi: 24500000 }, { day: '2026-12-14', investasi: 1 }]
  const t = investTrend(snaps, 24794000, '2026-12-14')
  assert.deepEqual(t.series, [24000000, 24500000, 24794000])
  assert.equal(Math.round(t.change.pct * 10) / 10, 1.2)
  assert.equal(t.change.daily, true)
  assert.equal(investTrend([], 5, '2026-12-14').change, null)
})

console.log(`${n} pemeriksaan lulus`)
