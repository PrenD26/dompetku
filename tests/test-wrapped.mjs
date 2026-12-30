import assert from 'node:assert/strict'
import { computeWrappedStats, wrappedSlides } from '../src/lib/finance/wrapped.js'

const categories = [{ id: 1, name: 'Makan' }, { id: 9, name: 'Penyesuaian saldo', sistem: 'penyesuaian_saldo' }]
const tx = (occurred_on, kind, amount, category_id = 1) => ({ occurred_on, kind, amount, category_id })
const s = computeWrappedStats({
  year: 2026,
  categories,
  txs: [
    tx('2026-01-05', 'pemasukan', 1000000), tx('2026-01-05', 'pengeluaran', 200000),
    tx('2026-02-01', 'pengeluaran', '50000'), tx('2025-12-31', 'pengeluaran', 999),
    tx('2026-03-01', 'transfer', 999), tx('2026-03-01', 'pengeluaran', 999, 9),
  ],
  snapshots: [{ day: '2026-01-01', saldo: 1000, investasi: 0 }],
  wealthNow: 1500,
})
assert.equal(s.totalTx, 3)
assert.equal(s.activeDays, 2)
assert.equal(s.income, 1000000)
assert.equal(s.expense, 250000)
assert.equal(s.topCategories[0].name, 'Makan')
assert.equal(s.biggestDay.amount, 200000)
assert.equal(s.bestMonth.label, 'Januari')
assert.equal(s.growth.pct, 50)
assert.equal(wrappedSlides(s).length, 7)
assert.ok(!JSON.stringify(wrappedSlides(s, { masked: true })).includes('250.000'))
assert.equal(computeWrappedStats({ year: 2026 }).totalTx, 0)
console.log('test-wrapped: lulus')
