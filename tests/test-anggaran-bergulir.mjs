/* Uji fase 5: anggaran bergulir + peringatan 80%/100%. Jalankan: node tests/test-anggaran-bergulir.mjs */
import assert from 'node:assert/strict'
import { cycleFor, prevCycle, withCarry } from '../src/lib/finance/budget.js'
import { alertText, keepCurrent, pendingAlerts } from '../src/lib/finance/anggaranAlert.js'

const d = (s) => new Date(s + 'T00:00:00')
const spend = (cat, amount, day) => ({ kind: 'pengeluaran', category_id: cat, amount, occurred_on: day })

/* Siklus sebelumnya: bulan kalender dan gajian tanggal 25 */
assert.equal(prevCycle(null, cycleFor(null, d('2026-12-10'))).start, '2026-11-01')
assert.equal(prevCycle(25, cycleFor(25, d('2026-12-10'))).start, '2026-10-25')

/* Sisa dan kelebihan dibawa satu siklus; mati bila rollover_since belum terisi atau siklus lalu lebih tua */
{
  const txs = [spend('a', 300000, '2026-11-05'), spend('b', 700000, '2026-11-10'), spend('c', 100000, '2026-11-10')]
  const out = withCarry([
    { category_id: 'a', amount: 500000, rollover_since: '2026-11-01' }, // sisa 200rb
    { category_id: 'b', amount: 500000, rollover_since: '2026-11-01' }, // lebih 200rb
    { category_id: 'c', amount: 500000, rollover_since: '2026-12-01' }, // dinyalakan siklus ini: belum bawa
    { category_id: 'd', amount: 500000, rollover_since: null },         // mati
  ], txs, null, d('2026-12-10'))
  const by = Object.fromEntries(out.map((b) => [b.category_id, b]))
  assert.equal(by.a.carry, 200000); assert.equal(by.a.amount, 700000); assert.equal(by.a.base_amount, 500000)
  assert.equal(by.b.carry, -200000); assert.equal(by.b.amount, 300000)
  assert.equal(by.c.carry, 0); assert.equal(by.c.amount, 500000)
  assert.equal(by.d.carry, 0); assert.equal(by.d.amount, 500000)
}

/* Kelebihan besar tidak membuat batas hilang (minimal 1) */
{
  const [b] = withCarry([{ category_id: 'a', amount: 100000, rollover_since: '2026-11-01' }],
    [spend('a', 900000, '2026-11-05')], null, d('2026-12-10'))
  assert.equal(b.amount, 1)
}

/* Peringatan: sekali per tingkat per siklus, 100% menandai 80% juga */
{
  const cycle = cycleFor(null, d('2026-12-10'))
  const cats = [{ id: 'a', name: 'Makan' }, { id: 'b', name: 'Transport' }]
  const budgets = [{ category_id: 'a', amount: 100 }, { category_id: 'b', amount: 100 }]
  const first = pendingAlerts({ budgets, spent: { a: 85, b: 120 }, categories: cats, cycle })
  assert.deepEqual(first.alerts.map((x) => [x.name, x.level]), [['Transport', 100], ['Makan', 80]])
  assert.equal(first.keys.length, 3) // b:100, b:80, a:80
  const again = pendingAlerts({ budgets, spent: { a: 85, b: 120 }, categories: cats, cycle, seen: first.keys })
  assert.equal(again.alerts.length, 0)
  const up = pendingAlerts({ budgets, spent: { a: 105, b: 120 }, categories: cats, cycle, seen: first.keys })
  assert.deepEqual(up.alerts.map((x) => [x.name, x.level]), [['Makan', 100]])
  assert.equal(pendingAlerts({ budgets, spent: { a: 79 }, categories: cats, cycle }).alerts.length, 0)
  assert.equal(alertText(first.alerts), 'Transport melewati batas, Makan sudah 85%')
  assert.deepEqual(keepCurrent(['2026-11-01:a:80', '2026-12-01:a:80'], '2026-12-01'), ['2026-12-01:a:80'])
}

console.log('anggaran bergulir + peringatan: OK')
