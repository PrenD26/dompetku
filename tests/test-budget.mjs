/* Uji siklus anggaran + kekayaan bersih. Jalankan: node tests/test-budget.mjs */
import assert from 'node:assert/strict'
import { cycleFor, safeToSpend, budgetPerGrup } from '../src/lib/finance/budget.js'
import { debtTotals, netWorth, outstanding } from '../src/lib/finance/networth.js'

const d = (s) => new Date(s + 'T00:00:00')

/* Bulan kalender (payday NULL/1) */
{
  const c = cycleFor(null, d('2026-11-21'))
  assert.equal(c.start, '2026-11-01')
  assert.equal(c.end, '2026-11-30')
  assert.equal(c.daysLeft, 10) // 21..30 inklusif
  assert.equal(c.inCycle('2026-11-01'), true)
  assert.equal(c.inCycle('2026-12-01'), false)
}

/* Gajian 25, sebelum tanggal gajian → siklus bulan lalu */
{
  const c = cycleFor(25, d('2026-11-21'))
  assert.equal(c.start, '2026-10-25')
  assert.equal(c.end, '2026-11-24')
  assert.equal(c.daysLeft, 4) // 21..24
}

/* Tepat di hari gajian → siklus baru dimulai */
{
  const c = cycleFor(25, d('2026-11-25'))
  assert.equal(c.start, '2026-11-25')
  assert.equal(c.end, '2026-12-24')
}

/* Tanggal 31 di bulan pendek dijepit ke hari terakhir */
{
  const c = cycleFor(31, d('2026-03-15'))
  assert.equal(c.start, '2026-02-28')
  assert.equal(c.end, '2026-03-30')
}

/* Gajian 1 → tetap bulan kalender, bukan siklus 1..0 */
{
  const c = cycleFor(1, d('2026-02-10'))
  assert.equal(c.start, '2026-02-01')
  assert.equal(c.end, '2026-02-28')
}

/* Aman sampai gajian */
{
  const s = safeToSpend(1_000_000, 400_000, { daysLeft: 10, endLabel: '24 Nov' })
  assert.equal(s.left, 600_000)
  assert.equal(s.perDay, 60_000)
  assert.equal(s.over, false)
  assert.equal(s.until, '24 Nov')

  const over = safeToSpend(500_000, 650_000, { daysLeft: 5 })
  assert.equal(over.left, -150_000)
  assert.equal(over.perDay, 0)
  assert.equal(over.over, true)

  assert.equal(safeToSpend(0, 0, { daysLeft: 5 }), null)
}

/* Kekayaan bersih */
{
  assert.equal(outstanding({ status: 'paid', remaining: 900 }), 0)
  assert.equal(outstanding({ status: 'active', remaining: -5 }), 0)

  const debts = [
    { type: 'piutang', status: 'active', remaining: 250_000 },
    { type: 'hutang', status: 'partial', remaining: 100_000 },
    { type: 'hutang', status: 'paid', remaining: 999_999 },
  ]
  assert.deepEqual(debtTotals(debts), { receivable: 250_000, payable: 100_000 })

  const n = netWorth(5_000_000, debts)
  assert.equal(n.gross, 5_000_000)
  assert.equal(n.net, 5_150_000)
}

/* Anggaran per grup: hanya kategori beranggaran yang dijumlahkan. */
{
  const groups = [
    { id: 'g1', kind: 'pengeluaran', name: 'Kebutuhan', position: 0 },
    { id: 'g2', kind: 'pengeluaran', name: 'Keinginan', position: 1 },
    { id: 'g3', kind: 'pemasukan', name: 'Bukan pengeluaran' },
  ]
  const map = [
    { category_id: 'c1', group_id: 'g1' },
    { category_id: 'c2', group_id: 'g1' },
    { category_id: 'c3', group_id: 'g2' },
  ]
  const rows = [
    { id: 'c1', limit: 1000, used: 600 },
    { id: 'c2', limit: 500, used: 500 },
    { id: 'c3', limit: 400, used: 200 },
    { id: 'c4', limit: 100, used: 50 },
  ]
  const out = budgetPerGrup(rows, groups, map)
  assert.deepEqual(out.map((g) => [g.key, g.name, g.limit, g.used, g.count]), [
    ['g:g1', 'Kebutuhan', 1500, 1100, 2],
    ['g:g2', 'Keinginan', 400, 200, 1],
    ['__nogrup', 'Tanpa grup', 100, 50, 1],
  ])
  assert.equal(Math.round(out[0].pct), 73)
  assert.equal(out[0].used, 1100)
  assert.deepEqual(budgetPerGrup(rows, [], []), [])
  assert.deepEqual(budgetPerGrup(rows, groups, []).map((g) => g.key), ['__nogrup'])
  assert.deepEqual(budgetPerGrup([{ id: 'c1', limit: 100, used: 0 }], groups, map).map((g) => [g.key, g.name]), [['g:g1', 'Kebutuhan']])
}

console.log('test-budget: ok')
