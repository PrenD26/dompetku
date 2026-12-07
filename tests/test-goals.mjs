import assert from 'node:assert/strict'
import {
  allocatedByWallet, checkAllocation, freeBalance, goalSaved, isAllocGoal, overAllocated, withGoalProgress,
} from '../src/lib/finance/goals.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

const e = (goal_id, account_id, amount, entry_date = '2026-11-01') => ({ goal_id, account_id, amount, entry_date })
const balances = { bca: 5000000, gopay: 400000 }
const goals = [
  { id: 'liburan', name: 'Liburan', target_amount: 4000000, account_id: null },
  { id: 'laptop', name: 'Laptop', target_amount: 9000000, account_id: null },
  { id: 'lama', name: 'Tujuan lama', target_amount: 1000000, account_id: 'gopay' },
]
const entries = [
  e('liburan', 'bca', 1500000, '2026-10-01'),
  e('liburan', 'bca', 500000, '2026-11-20'),
  e('liburan', 'bca', -300000, '2026-11-25'),
  e('laptop', 'bca', 2000000, '2026-11-02'),
  e('laptop', 'gopay', 100000, '2026-11-03'),
]

check('satu wallet boleh dipakai beberapa tujuan', () => {
  const out = withGoalProgress(goals, entries, balances)
  assert.equal(out.find((g) => g.id === 'liburan').saved, 1700000)
  assert.equal(out.find((g) => g.id === 'laptop').saved, 2100000)
  assert.deepEqual(allocatedByWallet(entries), { bca: 3700000, gopay: 100000 })
})

check('progres satu tujuan bisa bersumber dari beberapa wallet', () => {
  const laptop = withGoalProgress(goals, entries, balances).find((g) => g.id === 'laptop')
  assert.deepEqual(laptop.byWallet, { bca: 2000000, gopay: 100000 })
})

check('tujuan lama tetap memakai seluruh saldo walletnya', () => {
  const lama = withGoalProgress(goals, entries, balances).find((g) => g.id === 'lama')
  assert.equal(isAllocGoal(lama), false)
  assert.equal(lama.saved, 400000)
  assert.equal(goalSaved({ account_id: 'gopay' }, balances), 400000)
})

check('goalSaved untuk data mentah tanpa saved tidak pernah negatif', () => {
  assert.equal(goalSaved({ account_id: 'hilang' }, balances), 0)
  assert.equal(goalSaved({ account_id: 'bca' }, { bca: -50 }), 0)
  assert.equal(goalSaved(null, balances), 0)
})

check('penarikan melebihi setoran tidak membuat progres negatif', () => {
  const out = withGoalProgress([goals[0]], [e('liburan', 'bca', 100000), e('liburan', 'bca', -250000)], balances)
  assert.equal(out[0].saved, 0)
  assert.deepEqual(out[0].byWallet, {})
})

check('tanggal setoran terakhir mengabaikan penarikan', () => {
  const liburan = withGoalProgress(goals, entries, balances).find((g) => g.id === 'liburan')
  assert.equal(liburan.lastDeposit, '2026-11-20')
  assert.equal(withGoalProgress([goals[1]], [], balances)[0].lastDeposit, null)
})

check('saldo bebas = saldo wallet dikurangi semua alokasi', () => {
  const allocated = allocatedByWallet(entries)
  assert.equal(freeBalance('bca', balances, allocated), 1300000)
  assert.equal(freeBalance('gopay', balances, allocated), 300000)
  assert.equal(freeBalance('baru', balances, allocated), 0)
})

check('alokasi melebihi saldo wallet terdeteksi', () => {
  const allocated = allocatedByWallet(entries)
  assert.deepEqual(overAllocated(balances, allocated), [])
  const after = { ...balances, bca: 3000000 }
  assert.deepEqual(overAllocated(after, allocated), [{ id: 'bca', over: 700000 }])
})

check('menyisihkan dibatasi saldo bebas wallet', () => {
  const allocated = allocatedByWallet(entries)
  const ok = checkAllocation({ mode: 'tambah', amount: 1300000, accountId: 'bca', balances, allocated })
  assert.equal(ok.ok, true)
  const over = checkAllocation({ mode: 'tambah', amount: 1300001, accountId: 'bca', balances, allocated })
  assert.equal(over.ok, false)
  assert.equal(checkAllocation({ mode: 'tambah', amount: 10, accountId: '', balances, allocated }).ok, false)
  assert.equal(checkAllocation({ mode: 'tambah', amount: 0, accountId: 'bca', balances, allocated }).ok, false)
})

check('menarik dibatasi dana tujuan di wallet itu', () => {
  const laptop = withGoalProgress(goals, entries, balances).find((g) => g.id === 'laptop')
  assert.equal(checkAllocation({ mode: 'tarik', amount: 2000000, accountId: 'bca', goal: laptop }).ok, true)
  assert.equal(checkAllocation({ mode: 'tarik', amount: 2000001, accountId: 'bca', goal: laptop }).ok, false)
  assert.equal(checkAllocation({ mode: 'tarik', amount: 1, accountId: 'gopay', goal: { byWallet: {} } }).ok, false)
})

check('dana dari wallet yang sudah dihapus masih bisa ditarik', () => {
  const orphan = withGoalProgress([goals[0]], [e('liburan', null, 400000)], balances)[0]
  assert.equal(orphan.saved, 400000)
  assert.equal(checkAllocation({ mode: 'tarik', amount: 400000, accountId: null, goal: orphan }).ok, true)
  assert.deepEqual(allocatedByWallet([e('liburan', null, 400000)]), {})
})

console.log(`\n${n} pemeriksaan tujuan lulus`)
