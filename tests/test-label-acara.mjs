/* Label acara (#lebaran, #renovasi): hashtag di catatan transaksi.
   Jalankan: `node tests/test-label-acara.mjs` */
import assert from 'node:assert/strict'
import {
  adaLabel, labelDariCatatan, lepasLabel, normalLabel, pasangLabel, rekapLabel, saranLabel,
} from '../src/lib/finance/labelAcara.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

check('label dari catatan: huruf kecil, tanpa duplikat, tanda baca diabaikan', () => {
  assert.deepEqual(labelDariCatatan('beli kue #Lebaran #renovasi #lebaran'), ['lebaran', 'renovasi'])
  assert.deepEqual(labelDariCatatan('tiket (#Liburan), makan #lebaran.'), ['liburan', 'lebaran'])
  assert.deepEqual(labelDariCatatan('email a#b bukan label'), [])
  assert.deepEqual(labelDariCatatan('tanpa label'), [])
  assert.deepEqual(labelDariCatatan(null), [])
  assert.equal(normalLabel(' #Renovasi '), 'renovasi')
  assert.equal(adaLabel('beli #lebaran', '#Lebaran'), true)
  assert.equal(adaLabel('beli #lebaran-2', 'lebaran'), false)
})

check('pasang dan lepas label tanpa dobel, dan menjaga batas 120 huruf', () => {
  assert.equal(pasangLabel('makan', 'Lebaran'), 'makan #lebaran')
  assert.equal(pasangLabel('makan #lebaran', 'lebaran'), 'makan #lebaran')
  assert.equal(pasangLabel('', '#renovasi'), '#renovasi')
  assert.equal(pasangLabel('makan', ''), 'makan')
  assert.equal(lepasLabel('makan #lebaran enak', 'lebaran'), 'makan enak')
  assert.equal(lepasLabel('#lebaran #renovasi', 'lebaran'), '#renovasi')
  assert.equal(lepasLabel('beli #lebaran-2', 'lebaran'), 'beli #lebaran-2')
  assert.equal(lepasLabel('tanpa label', 'lebaran'), 'tanpa label')
  const panjang = 'a'.repeat(118)
  const out = pasangLabel(panjang, 'lebaran')
  assert.ok(out.length <= 120, 'catatan tetap di bawah batas')
  assert.ok(out.endsWith('#lebaran'), 'labelnya utuh')
})

check('rekap label: pengeluaran lintas kategori, wallet, bulan, dan rentang tanggal', () => {
  const txs = [
    { id: 't1', kind: 'pengeluaran', amount: 100_000, note: 'kue #Lebaran', category_id: 1, account_id: 'a1', occurred_on: '2026-03-20' },
    { id: 't2', kind: 'pengeluaran', amount: 250_000, note: 'baju #lebaran #renovasi', category_id: 2, account_id: 'a2', occurred_on: '2026-03-25' },
    { id: 't3', kind: 'pengeluaran', amount: 500_000, note: 'cat #renovasi', category_id: 1, account_id: 'a1', occurred_on: '2026-04-02' },
    { id: 't4', kind: 'pemasukan', amount: 900_000, note: 'THR #lebaran', category_id: 3, account_id: 'a1', occurred_on: '2026-03-19' },
    { id: 't5', kind: 'transfer', amount: 75_000, note: 'pindah #lebaran', category_id: null, account_id: 'a1', occurred_on: '2026-03-21' },
    { id: 't6', kind: 'pengeluaran', amount: 40_000, note: 'kopi', category_id: 1, account_id: 'a1', occurred_on: '2026-03-22' },
  ]
  const labels = rekapLabel(txs)
  assert.deepEqual(labels.map((x) => x.label), ['renovasi', 'lebaran'], 'urut total terbesar')
  const lebaran = labels.find((x) => x.label === 'lebaran')
  assert.equal(lebaran.total, 350_000)
  assert.equal(lebaran.count, 2)
  assert.deepEqual(lebaran.categories, [{ key: 2, total: 250_000, count: 1 }, { key: 1, total: 100_000, count: 1 }])
  assert.deepEqual(lebaran.wallets, [{ key: 'a2', total: 250_000, count: 1 }, { key: 'a1', total: 100_000, count: 1 }])
  assert.deepEqual(lebaran.months, [{ key: '2026-03', total: 350_000, count: 2 }])
  assert.equal(lebaran.first, '2026-03-20')
  assert.equal(lebaran.last, '2026-03-25')
  assert.deepEqual(lebaran.txs.map((t) => t.id), ['t2', 't1'], 'transaksi terbaru dulu')
  const renovasi = labels.find((x) => x.label === 'renovasi')
  assert.equal(renovasi.total, 750_000)
  assert.equal(renovasi.count, 2)
  assert.deepEqual(renovasi.months.map((m) => m.key), ['2026-04', '2026-03'])
  assert.deepEqual(rekapLabel([]), [])
})

check('saran label: paling sering dipakai, lalu yang terbaru', () => {
  const txs = [
    { occurred_on: '2026-03-01', note: '#lebaran' },
    { occurred_on: '2026-03-02', note: '#lebaran #renovasi' },
    { occurred_on: '2026-03-03', note: '#liburan' },
  ]
  assert.deepEqual(saranLabel(txs).map((x) => x.label), ['lebaran', 'liburan', 'renovasi'])
  assert.deepEqual(saranLabel(txs, 2).map((x) => x.label), ['lebaran', 'liburan'])
  assert.deepEqual(saranLabel([]), [])
})

console.log(`\n${n} pemeriksaan lolos`)
