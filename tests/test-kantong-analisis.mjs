/* Pindah kantong (transfer antar wallet satu kelompok) bukan pemasukan dan bukan pengeluaran:
   `node tests/test-kantong-analisis.mjs` (docs/kantong.md fase 3). */
import assert from 'node:assert/strict'
import { categorySummary, monthlySummary, wealthHistory } from '../src/lib/data/local.js'
import { deleteEffects, totalsOf } from '../src/lib/finance/riwayat.js'
import { isPindahKantong, kelompokMap } from '../src/lib/finance/walletInduk.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

const now = new Date()
const day = now.toLocaleDateString('en-CA')
const month = day.slice(0, 7) + '-01'

const accounts = [
  { id: 'bca', name: 'BCA', kind: 'bank', balance: 1000, induk_id: null },
  { id: 'lib', name: 'Liburan', kind: 'bank', balance: 500, induk_id: 'bca' },
]
const tx = (id, kind, amount, extra = {}) => ({ id, kind, type: kind, amount, occurred_on: day, account_id: 'bca', category_id: null, ...extra })
const txs = [
  tx('gaji', 'pemasukan', 5000),
  tx('makan', 'pengeluaran', 200, { category_id: 'c1' }),
  tx('pindah', 'transfer', 700, { to_account_id: 'lib' }),
  tx('balik', 'transfer', 100, { account_id: 'lib', to_account_id: 'bca' }),
]

check('transfer antar kantong dikenali sebagai Pindah kantong', () => {
  const k = kelompokMap(accounts)
  assert.deepEqual(txs.map((t) => isPindahKantong(t, k)), [false, false, true, true])
})

check('ringkasan bulanan tidak menghitung pindah kantong', () => {
  const m = monthlySummary(txs, 1).at(-1)
  assert.equal(m.income, 5000)
  assert.equal(m.expense, 200)
})

check('ringkasan per kategori tidak menghitung pindah kantong', () => {
  const rows = categorySummary(txs, month)
  assert.equal(rows.reduce((s, r) => s + r.total, 0), 5200)
  assert.ok(rows.every((r) => r.kind === 'pemasukan' || r.kind === 'pengeluaran'))
})

check('total riwayat mengabaikan pindah kantong', () => {
  const t = totalsOf(txs, false)
  assert.equal(t.masuk, 5000)
  assert.equal(t.keluar, 200)
})

check('saldo keseluruhan tidak berubah oleh pindah kantong', () => {
  const rows = wealthHistory({ openings: [{ opening_balance: 1000 }], txs, trades: [], snapshots: [], months: 1 })
  assert.equal(rows.at(-1).saldo, 1000 + 5000 - 200)
})

check('menghapus pindah kantong hanya memindahkan efek antar wallet, jumlah bersih nol', () => {
  const d = deleteEffects([txs[2]])
  assert.equal(d.bca, 700)
  assert.equal(d.lib, -700)
  assert.equal(Object.values(d).reduce((s, v) => s + v, 0), 0)
})

console.log(`OK — ${n} pemeriksaan`)
