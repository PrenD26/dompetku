import assert from 'node:assert/strict'
import { upcomingBills, monthSpend, topCategories, weekBars, noteStreak, investTrend, dailyAllowance, quickEntries, savingsRate, subscriptions, weekdaySpend } from '../src/lib/finance/widgetData.js'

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

check('jatah harian: aman, hati-hati, lewat batas; tanpa anggaran tidak ada', () => {
  const cycle = { start: '2026-12-01', end: '2026-12-31' }
  const safe = (perDay, left, over = false) => ({ limit: 3000000, spent: 3000000 - left, left, days: 14, perDay, over })
  const ok = dailyAllowance(safe(120000, 1680000), cycle)
  assert.deepEqual([ok.status, ok.perDay, ok.days, ok.leftPct], ['ok', 120000, 14, 56])
  assert.equal(dailyAllowance(safe(60000, 840000), cycle).status, 'warn')
  assert.equal(dailyAllowance(safe(0, -50000, true), cycle).status, 'over')
  assert.equal(dailyAllowance(null, cycle), null)
})

check('catat cepat: nama + nominal sama minimal dua kali, satu entri per nama, wallet terbaru', () => {
  const t = (day, amount, note, account_id = 'w1', category_id = 'c1') => ({ kind: 'pengeluaran', occurred_on: day, amount, note, account_id, category_id })
  const q = quickEntries([
    t('2026-12-01', 18000, 'Kopi', 'w1'), t('2026-12-05', 18000, 'kopi', 'w2'), t('2026-12-10', 18000, 'Kopi', 'w2'),
    t('2026-12-03', 20000, 'Kopi'), t('2026-12-04', 3000, 'Parkir'), t('2026-12-09', 3000, 'Parkir'),
    t('2026-12-08', 50000, 'Bensin'), t('2026-12-10', 9000, '', 'w1', 'mk'), t('2026-12-11', 9000, '', 'w1', 'mk'),
    t('2025-01-01', 7000, 'Lama'), t('2025-01-02', 7000, 'Lama'),
    { kind: 'pemasukan', occurred_on: '2026-12-02', amount: 18000, note: 'Kopi' },
  ], '2026-12-14', { mk: 'Makan' })
  assert.deepEqual(q.map((x) => [x.label, x.amount, x.count]), [['Kopi', 18000, 3], ['Makan', 9000, 2], ['Parkir', 3000, 2]])
  assert.equal(q[0].accountId, 'w2')
})

check('rasio menabung: persen siklus ini dan selisih poin dari siklus lalu', () => {
  const inRange = (a, b) => ({ inCycle: (d) => !!d && d >= a && d <= b })
  const cur = inRange('2026-12-01', '2026-12-31')
  const prev = inRange('2026-11-01', '2026-11-30')
  const tx = (kind, day, amount) => ({ kind, occurred_on: day, amount })
  const txs = [tx('pemasukan', '2026-12-01', 10000000), tx('pengeluaran', '2026-12-05', 7800000),
    tx('pemasukan', '2026-11-01', 10000000), tx('pengeluaran', '2026-11-05', 8200000)]
  assert.deepEqual(savingsRate(txs, cur, prev), { pct: 22, delta: 4 })
  assert.deepEqual(savingsRate(txs.slice(0, 2), cur, prev), { pct: 22, delta: null })
  assert.equal(savingsRate([tx('pengeluaran', '2026-12-05', 5)], cur, prev).pct, null)
})

check('langganan bulanan: hanya pengeluaran aktif, tiga terbesar, total semuanya', () => {
  const r = (id, amount, note, extra = {}) => ({ id, active: true, kind: 'pengeluaran', amount, note, ...extra })
  const s = subscriptions([r(1, 380000, 'Internet'), r(2, 186000, 'Streaming'), r(3, 150000, 'Gym'), r(4, 99000, 'Cloud'),
    r(5, 9, 'Mati', { active: false }), r(6, 9, 'Gaji', { kind: 'pemasukan' })])
  assert.deepEqual(s.items.map((x) => x.name), ['Internet', 'Streaming', 'Gym'])
  assert.equal(s.total, 815000)
  assert.equal(s.count, 4)
})

check('langganan: jadwal mingguan dan tahunan diubah ke setara per bulan', () => {
  const r = (id, amount, note, extra = {}) => ({ id, active: true, kind: 'pengeluaran', amount, note, ...extra })
  const s = subscriptions([
    r(1, 100000, 'Kebersihan', { freq: 'mingguan' }),
    r(2, 1200000, 'Asuransi', { freq: 'tahunan' }),
    r(3, 90000, 'Internet'),
  ])
  assert.deepEqual(s.items.map((x) => [x.name, x.amount]), [['Kebersihan', 433333], ['Asuransi', 100000], ['Internet', 90000]])
  assert.equal(s.total, 623333)
})

check('hari paling boros: rata-rata per hari dalam sepekan, null bila datanya sedikit', () => {
  const out = (day, amount) => ({ kind: 'pengeluaran', occurred_on: day, amount })
  const txs = [out('2026-12-12', 400000), out('2026-12-05', 220000), out('2026-12-07', 50000), out('2026-12-08', 50000), out('2026-12-09', 50000), out('2026-12-10', 50000)]
  const w = weekdaySpend(txs, '2026-12-14')
  assert.deepEqual([w.name, w.avg, w.top], ['Sabtu', 310000, 5])
  assert.equal(w.days[0].total, 25000) // Senin muncul dua kali sejak 5 Des
  assert.equal(weekdaySpend(txs.slice(0, 4), '2026-12-14'), null)
})

console.log(`${n} pemeriksaan lulus`)
