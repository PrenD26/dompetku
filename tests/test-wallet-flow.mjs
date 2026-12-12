/* Aliran uang wallet (kartu di Kekayaan). Jalankan: `node tests/test-wallet-flow.mjs` */
import assert from 'node:assert/strict'
import { balanceSeries, monthFlow, recentTxs, txDelta } from '../src/lib/finance/walletFlow.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

const A = new Set(['a'])
const AB = new Set(['a', 'b'])
const tx = (o) => ({ amount: 0, ...o })

check('pemasukan menambah, pengeluaran mengurangi', () => {
  assert.equal(txDelta(tx({ kind: 'pemasukan', account_id: 'a', amount: 500 }), A), 500)
  assert.equal(txDelta(tx({ kind: 'pengeluaran', account_id: 'a', amount: 200 }), A), -200)
  assert.equal(txDelta(tx({ kind: 'pengeluaran', account_id: 'z', amount: 200 }), A), 0)
})

check('transfer: keluar dari asal, masuk ke tujuan, nol bila satu kelompok', () => {
  const t = tx({ kind: 'transfer', account_id: 'a', to_account_id: 'c', amount: 100 })
  assert.equal(txDelta(t, A), -100)
  assert.equal(txDelta({ ...t, account_id: 'c', to_account_id: 'a' }, A), 100)
  assert.equal(txDelta({ ...t, to_account_id: 'b' }, AB), 0)
})

check('tabungan bersama mengikuti arahnya', () => {
  const setor = tx({ kind: 'transfer', account_id: 'a', group_id: 'g', amount: 300 })
  assert.equal(txDelta(setor, A), -300)
  assert.equal(txDelta({ ...setor, group_dir: 'in' }, A), 300)
})

check('investasi: beli = jumlah + biaya keluar, jual = jumlah - biaya masuk, tanpa wallet = 0', () => {
  const beli = tx({ type: 'investasi', kind: 'beli', account_id: 'a', amount: 1000, fee: 10 })
  assert.equal(txDelta(beli, A), -1010)
  assert.equal(txDelta({ ...beli, kind: 'jual' }, A), 990)
  assert.equal(txDelta({ ...beli, account_id: null }, A), 0)
})

check('aliran bulan ini hanya menghitung bulan itu dan mengabaikan pindah kantong', () => {
  const txs = [
    tx({ kind: 'pemasukan', account_id: 'a', amount: 1000, occurred_on: '2026-12-10' }),
    tx({ kind: 'pengeluaran', account_id: 'a', amount: 300, occurred_on: '2026-12-11' }),
    tx({ kind: 'pengeluaran', account_id: 'a', amount: 999, occurred_on: '2026-11-30' }),
    tx({ kind: 'transfer', account_id: 'a', to_account_id: 'b', amount: 50, occurred_on: '2026-12-09' }),
  ]
  assert.deepEqual(monthFlow(txs, A, '2026-12'), { inn: 1000, out: 350 })
  assert.deepEqual(monthFlow(txs, AB, '2026-12'), { inn: 1000, out: 300 })
})

check('seri saldo dibangun mundur dari saldo hari ini', () => {
  const now = new Date(2026, 11, 12)
  const txs = [
    tx({ kind: 'pengeluaran', account_id: 'a', amount: 200, occurred_on: '2026-12-12' }),
    tx({ kind: 'pemasukan', account_id: 'a', amount: 1000, occurred_on: '2026-12-10' }),
  ]
  const s = balanceSeries(txs, A, 5000, 5, now)
  assert.equal(s.length, 5)
  assert.deepEqual(s.map((p) => p.day), ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'])
  assert.deepEqual(s.map((p) => p.val), [4200, 4200, 5200, 5200, 5000])
})

check('transaksi terbaru: hanya yang menyentuh wallet, sebanyak batas', () => {
  const txs = [
    tx({ id: 1, kind: 'pengeluaran', account_id: 'z', amount: 1 }),
    tx({ id: 2, kind: 'pemasukan', account_id: 'a', amount: 1 }),
    tx({ id: 3, kind: 'transfer', account_id: 'b', to_account_id: 'a', amount: 1 }),
    tx({ id: 4, kind: 'pengeluaran', account_id: 'a', amount: 1 }),
  ]
  assert.deepEqual(recentTxs(txs, A, 2).map((x) => x.id), [2, 3])
})

console.log(`\n${n} uji lulus`)
