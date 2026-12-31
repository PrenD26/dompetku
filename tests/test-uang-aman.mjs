import assert from 'node:assert/strict'
import { uangAman, simulatePurchase } from '../src/lib/finance/uangAman.js'
import { cycleFor } from '../src/lib/finance/budget.js'
const now = new Date(2026, 0, 15)
const cycle = cycleFor(1, now)
const plan = uangAman({ accounts: [{ id: 'a', balance: 1000000 }, { id: 'p', kind: 'paylater', balance: -300000 }], goalEntries: [{ account_id: 'a', amount: 200000 }], cycle, recurring: [{ id: 'r', active: true, kind: 'pengeluaran', amount: 300000, next_due: '2026-01-20', freq: 'bulanan' }] }, now)
assert.equal(plan.free, 800000)
assert.equal(plan.reserved, 200000)
assert.equal(plan.safe, 500000)
assert.equal(simulatePurchase(plan, 600000).low, -100000)
assert.equal(simulatePurchase(plan, 500000).within, true)
assert.equal(simulatePurchase(plan, 0), null)
const legacy = uangAman({ accounts: [{ id: 'a', balance: 1000000 }], goals: [{ account_id: 'a' }], goalEntries: [{ account_id: 'a', amount: 200000 }], cycle }, now)
assert.equal(legacy.free, 0)
const empty = uangAman({ accounts: [], cycle }, now)
assert.equal(empty.safe, 0)
console.log('Uang aman dan simulasi pembelian: OK')
