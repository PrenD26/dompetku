import assert from 'node:assert/strict'
import { mulaiRentang, trenKekayaan } from '../src/lib/finance/trenKekayaan.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const TODAY = '2026-12-30'
const snap = (day, saldo, investasi) => ({ day, saldo, investasi })

check('mulaiRentang menjepit hari ke panjang bulan', () => {
  assert.equal(mulaiRentang('2026-12-30', 3), '2026-09-30')
  assert.equal(mulaiRentang('2026-03-31', 1), '2026-02-28')
  assert.equal(mulaiRentang('2026-01-15', 12), '2025-01-15')
})

check('tanpa snapshot tidak mengarang tren', () => {
  assert.equal(trenKekayaan({ snapshots: [], total: 100, todayKey: TODAY }).enough, false)
  assert.equal(trenKekayaan({ snapshots: [snap(TODAY, 1, 1)], total: 100, todayKey: TODAY }).enough, false)
})

check('perubahan = titik hidup dikurangi pembanding, per bagian', () => {
  const t = trenKekayaan({
    snapshots: [snap('2026-06-30', 1000, 500), snap('2026-09-01', 1200, 600), snap('2026-12-01', 1500, 800)],
    total: 3000 + 50, investasi: 900, groupNow: 50, months: 6, todayKey: TODAY,
  })
  assert.equal(t.enough, true)
  assert.equal(t.terbatas, false)
  assert.equal(t.first.day, '2026-06-30')
  assert.equal(t.first.val, 1000 + 500 + 50)
  assert.equal(t.last.val, 3050)
  assert.equal(t.diff, 3050 - 1550)
  assert.equal(t.parts[0].diff, (3050 - 900 - 50) - 1000)
  assert.equal(t.parts[1].diff, 900 - 500)
  assert.equal(t.parts[0].diff + t.parts[1].diff, t.diff)
  assert.equal(t.high.day, TODAY)
})

check('riwayat lebih pendek dari rentang diberi tanda terbatas', () => {
  const t = trenKekayaan({ snapshots: [snap('2026-12-10', 1000, 0), snap('2026-12-20', 1100, 0)], total: 1300, investasi: 0, months: 12, todayKey: TODAY })
  assert.equal(t.terbatas, true)
  assert.equal(t.sejak, '2026-12-10')
  assert.equal(t.first.day, '2026-12-10')
})

check('titik grafik dibatasi dan ujungnya tetap', () => {
  const snapshots = Array.from({ length: 300 }, (_, i) => snap(new Date(2026, 0, 1 + i).toLocaleDateString('en-CA'), 1000 + i, 0))
    .filter((s) => s.day < TODAY)
  const t = trenKekayaan({ snapshots, total: 2000, investasi: 0, months: 12, todayKey: TODAY, maxPoints: 40 })
  assert.equal(t.chart.length, 40)
  assert.equal(t.chart[0], t.points[0])
  assert.equal(t.chart.at(-1), t.points.at(-1))
})

check('penurunan dan pembanding nol tidak merusak', () => {
  const turun = trenKekayaan({ snapshots: [snap('2026-10-01', 5000, 0)], total: 4000, investasi: 0, todayKey: TODAY })
  assert.equal(turun.up, false)
  assert.equal(turun.diff, -1000)
  const nol = trenKekayaan({ snapshots: [snap('2026-10-01', 0, 0)], total: 4000, investasi: 0, todayKey: TODAY })
  assert.equal(nol.pct, null)
})

console.log(`OK — ${n} pemeriksaan`)
