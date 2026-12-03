import assert from 'node:assert/strict'
import { forecast } from '../src/lib/finance/cashflow.js'
import { cycleFor } from '../src/lib/finance/budget.js'

const at = (day) => new Date(`${day}T12:00:00`)
const nov = cycleFor(1, at('2026-11-15'))
let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

check('tanpa data sama sekali tidak mengarang prediksi', () => {
  assert.equal(forecast({}, at('2026-11-15')).enough, false)
  assert.equal(forecast({ cycle: nov, balance: 0 }, at('2026-11-15')).enough, false)
})

check('tagihan berulang mengurangi saldo pada tanggalnya', () => {
  const f = forecast({
    cycle: nov, balance: 1000000,
    recurring: [{ id: 'r1', kind: 'pengeluaran', note: 'Sewa', amount: 300000, day_of_month: 20, next_due: '2026-11-20' }],
  }, at('2026-11-15'))
  assert.equal(f.enough, true)
  assert.equal(f.events.length, 1)
  assert.equal(f.events[0].date, '2026-11-20')
  assert.equal(f.endScheduled, 700000)
  assert.equal(f.series.length, 16)
  assert.equal(f.series.at(-1).date, '2026-11-30')
})

check('pemasukan berulang menambah saldo', () => {
  const f = forecast({
    cycle: nov, balance: 100000,
    recurring: [{ id: 'gaji', kind: 'pemasukan', note: 'Gaji', amount: 5000000, day_of_month: 25, next_due: '2026-11-25' }],
  }, at('2026-11-15'))
  assert.equal(f.endScheduled, 5100000)
})

check('jadwal lewat tempo dianggap jatuh hari ini', () => {
  const f = forecast({
    cycle: nov, balance: 500000,
    recurring: [{ id: 'r1', kind: 'pengeluaran', note: 'Listrik', amount: 200000, day_of_month: 10, next_due: '2026-11-10' }],
  }, at('2026-11-15'))
  assert.equal(f.events[0].date, '2026-11-15')
  assert.equal(f.events[0].overdue, true)
})

check('tanggal 31 dijepit ke akhir Februari', () => {
  const feb = cycleFor(1, at('2027-02-02'))
  const f = forecast({
    cycle: feb, balance: 1000000,
    recurring: [{ id: 'r1', kind: 'pengeluaran', note: 'Kartu kredit', amount: 100000, day_of_month: 31, next_due: '2027-02-28' }],
  }, at('2027-02-02'))
  assert.equal(f.events[0].date, '2027-02-28')
})

check('kategori berulang tidak dihitung dua kali lewat anggaran', () => {
  const base = { cycle: nov, balance: 1000000 }
  const withRecurring = forecast({
    ...base,
    recurring: [{ id: 'r1', kind: 'pengeluaran', note: 'Sewa', amount: 300000, category_id: 'sewa', day_of_month: 20, next_due: '2026-11-20' }],
    budgets: [{ category_id: 'sewa', amount: 300000 }],
  }, at('2026-11-15'))
  assert.equal(withRecurring.budgetPerDay, 0)

  const other = forecast({ ...base, budgets: [{ category_id: 'makan', amount: 320000 }] }, at('2026-11-15'))
  assert.ok(other.budgetPerDay > 0)
})

check('kebiasaan belanja memakai median tiga siklus', () => {
  const txs = [
    { kind: 'pengeluaran', occurred_on: '2026-09-10', amount: 300000, category_id: 'makan' },
    { kind: 'pengeluaran', occurred_on: '2026-10-10', amount: 310000, category_id: 'makan' },
    { kind: 'transfer', occurred_on: '2026-10-11', amount: 900000, category_id: null },
  ]
  const f = forecast({ cycle: nov, balance: 1000000, txs }, at('2026-11-15'))
  assert.equal(f.variablePerDay, 10000)
  assert.equal(f.endTypical, 1000000 - 10000 * 16)
})

check('kategori beranggota anggaran keluar dari kebiasaan belanja', () => {
  const txs = [
    { kind: 'pengeluaran', occurred_on: '2026-09-10', amount: 300000, category_id: 'makan' },
    { kind: 'pengeluaran', occurred_on: '2026-10-10', amount: 310000, category_id: 'makan' },
  ]
  const f = forecast({
    cycle: nov, balance: 1000000, txs,
    budgets: [{ category_id: 'makan', amount: 500000 }],
  }, at('2026-11-15'))
  assert.equal(f.variablePerDay, 0)
  assert.ok(f.budgetPerDay > 0)
})

check('hutang jatuh tempo bisa membuat saldo minus', () => {
  const f = forecast({
    cycle: nov, balance: 400000,
    debts: [{ id: 'd1', type: 'hutang', status: 'active', remaining: 500000, due_date: '2026-11-25', contact_name: 'Bank' }],
  }, at('2026-11-15'))
  assert.equal(f.lowDate, '2026-11-25')
  assert.ok(f.low < 0)
  assert.equal(f.endTypical, -100000)
})

check('hutang yang sudah lunas diabaikan', () => {
  const f = forecast({
    cycle: nov, balance: 400000,
    debts: [{ id: 'd1', type: 'hutang', status: 'paid', remaining: 0, due_date: '2026-11-25' }],
  }, at('2026-11-15'))
  assert.equal(f.enough, false)
})

console.log(`\n${n} pemeriksaan arus kas lulus`)
