/* Aliran uang wallet (kartu di Kekayaan). Jalankan: `node tests/test-wallet-flow.mjs` */
import assert from 'node:assert/strict'
import { balanceSeries, monthFlow, recentTxs, txDelta, withTrades } from '../src/lib/finance/walletFlow.js'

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

check('withTrades: trade ber-wallet digabung terbaru-dulu, tanpa wallet dibuang, daftar asal utuh', () => {
  const txs = [
    tx({ id: 't2', kind: 'pemasukan', account_id: 'a', amount: 1, occurred_on: '2026-12-12', created_at: '2' }),
    tx({ id: 't1', kind: 'pemasukan', account_id: 'a', amount: 1, occurred_on: '2026-12-10', created_at: '1' }),
  ]
  const trades = [
    { id: 'b1', kind: 'beli', account_id: 'a', amount: 100, fee: 0, occurred_on: '2026-12-11', created_at: '3' },
    { id: 'b2', kind: 'beli', account_id: null, amount: 100, fee: 0, occurred_on: '2026-12-11', created_at: '4' },
  ]
  const merged = withTrades(txs, trades)
  assert.deepEqual(merged.map((x) => x.id), ['t2', 'b1', 't1'])
  assert.equal(merged[1].type, 'investasi')
  assert.equal(txs.length, 2)
  assert.equal(trades[0].type, undefined)
  assert.equal(withTrades(txs, []), txs)
  assert.deepEqual(withTrades(undefined, undefined), [])
})

check('seri saldo ikut membalik trade: beli, jual, dividen', () => {
  const now = new Date(2026, 11, 12)
  const trades = [
    { id: 'b', kind: 'beli', account_id: 'a', amount: 1000, fee: 10, occurred_on: '2026-12-10', created_at: '1' },
    { id: 'j', kind: 'jual', account_id: 'a', amount: 400, fee: 0, occurred_on: '2026-12-11', created_at: '2' },
    { id: 'd', kind: 'dividen', account_id: 'a', amount: 50, fee: 5, occurred_on: '2026-12-12', created_at: '3' },
  ]
  /* Saldo hari ini 5000: sebelum dividen 4955, sebelum jual 4555, sebelum beli 5565. */
  const s = balanceSeries(withTrades([], trades), A, 5000, 5, now)
  assert.deepEqual(s.map((p) => p.val), [5565, 5565, 4555, 4955, 5000])
  /* Tanpa digabung, trade diabaikan dan seri datar: itulah bug yang diperbaiki. */
  assert.deepEqual(balanceSeries([], A, 5000, 5, now).map((p) => p.val), [5000, 5000, 5000, 5000, 5000])
})

check('aliran bulan ini dan transaksi terakhir menyertakan trade', () => {
  const txs = [tx({ id: 'x', kind: 'pemasukan', account_id: 'a', amount: 1000, occurred_on: '2026-12-02', created_at: '1' })]
  const trades = [
    { id: 'b', kind: 'beli', account_id: 'a', amount: 300, fee: 10, occurred_on: '2026-12-05', created_at: '2' },
    { id: 'd', kind: 'dividen', account_id: 'a', amount: 20, fee: 0, occurred_on: '2026-12-06', created_at: '3' },
    { id: 'o', kind: 'beli', account_id: 'z', amount: 999, fee: 0, occurred_on: '2026-12-06', created_at: '4' },
  ]
  const all = withTrades(txs, trades)
  assert.deepEqual(monthFlow(all, A, '2026-12'), { inn: 1020, out: 310 })
  assert.deepEqual(recentTxs(all, A, 3).map((x) => x.id), ['d', 'b', 'x'])
})

console.log(`\n${n} uji lulus`)
