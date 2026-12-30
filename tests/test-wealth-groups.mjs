/* Pengelompokan rincian Total Kekayaan. Jalankan: `node tests/test-wealth-groups.mjs` */
import assert from 'node:assert/strict'
import { MIN_COLLAPSIBLE, defaultOpenKey, groupHoldings, groupWallets, isCollapsible } from '../src/lib/finance/wealthGroups.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

const accounts = [
  { id: 1, name: 'Dompet', kind: 'tunai', balance: 50000 },
  { id: 2, name: 'BCA', kind: 'bank', balance: '1200000' },
  { id: 3, name: 'Jago', kind: 'bank', balance: 3600000 },
  { id: 4, name: 'GoPay', kind: 'ewallet', balance: 900000 },
  { id: 5, name: 'OVO', kind: 'ewallet', balance: 1450000 },
]

check('wallet dikelompokkan per jenis, kelompok dan isinya dari yang terbesar', () => {
  const g = groupWallets(accounts)
  assert.deepEqual(g.map((x) => x.key), ['bank', 'ewallet', 'tunai'])
  assert.deepEqual(g.map((x) => x.label), ['Bank', 'E-wallet', 'Tunai'])
  assert.deepEqual(g[0].items.map((a) => a.name), ['Jago', 'BCA'])
  assert.deepEqual(g[1].items.map((a) => a.name), ['OVO', 'GoPay'])
})

check('total kelompok menjumlah isinya; jumlah semua = jumlah saldo wallet', () => {
  const g = groupWallets(accounts)
  assert.deepEqual(g.map((x) => x.total), [4800000, 2350000, 50000])
  assert.equal(g.reduce((s, x) => s + x.total, 0), accounts.reduce((s, a) => s + Number(a.balance), 0))
})

check('wallet tanpa jenis dikenal masuk "Lainnya"; daftar kosong → tanpa kelompok', () => {
  assert.deepEqual(groupWallets([{ id: 9, name: 'X', kind: 'aneh', balance: 5 }]).map((x) => x.label), ['Lainnya'])
  assert.deepEqual(groupWallets([]), [])
  assert.deepEqual(groupWallets(), [])
})

const holdings = [
  { id: 'a', name: 'BBCA', type: 'saham', qty: 500, value: 4000000 },
  { id: 'b', name: 'TLKM', type: 'saham', qty: 1000, value: 3000000 },
  { id: 'c', name: 'Antam', type: 'emas', subtype: 'batangan', qty: 10, value: 9000000 },
  { id: 'd', name: 'Sudah dijual', type: 'saham', qty: 0, value: 0 },
]

check('investasi per tipe; aset yang sudah habis dijual tidak ikut', () => {
  const g = groupHoldings(holdings)
  assert.deepEqual(g.map((x) => x.label), ['Emas', 'Saham'])
  assert.deepEqual(g[1].items.map((h) => h.name), ['BBCA', 'TLKM'])
  assert.deepEqual(g.map((x) => x.total), [9000000, 7000000])
  assert.ok(!g.flatMap((x) => x.items).some((h) => h.id === 'd'))
})

check('keterangan baris: subjenis dan jumlah kepemilikan', () => {
  const g = groupHoldings(holdings)
  assert.equal(g[0].items[0].sub, 'Batangan \u00B7 10 gram')
  assert.equal(g[1].items[0].sub, '5 lot (500 lembar)')
})

check('aset fisik dan perhiasan satu kelompok "Aset fisik", tidak dobel', () => {
  const g = groupHoldings([
    ...holdings,
    { id: 'e', name: 'Rumah Bandung', type: 'properti', qty: 1, value: 900000000 },
    { id: 'f', name: 'Mobil Avanza', type: 'kendaraan', qty: 1, value: 160000000 },
    { id: 'g', name: 'Jam tangan', type: 'barang', qty: 1, value: 12000000 },
    { id: 'h', name: 'Perhiasan emas', type: 'emas', subtype: 'perhiasan', qty: 1, value: 5000000 },
  ])
  assert.deepEqual(g.map((x) => x.label), ['Aset fisik', 'Emas', 'Saham'])
  assert.deepEqual(g[0].items.map((x) => x.name), ['Rumah Bandung', 'Mobil Avanza', 'Jam tangan', 'Perhiasan emas'])
  assert.equal(g[0].total, 1077000000)
  /* Emas batangan tidak tercampur ke Aset fisik. */
  assert.deepEqual(g[1].items.map((x) => x.name), ['Antam'])
  assert.equal(g[0].items.find((x) => x.id === 'h').sub, 'Perhiasan \u00B7 1 gram')
})

check('data kosong aman', () => {
  assert.deepEqual(groupHoldings([]), [])
  assert.deepEqual(groupHoldings(), [])
})

check('kelompok berisi satu tidak jadi dropdown; dua ke atas ya', () => {
  assert.equal(MIN_COLLAPSIBLE, 2)
  const g = groupWallets(accounts)
  assert.deepEqual(g.map(isCollapsible), [true, true, false])
  assert.deepEqual(groupHoldings(holdings).map(isCollapsible), [false, true])
})

check('yang dibuka bawaan: kelompok terbesar yang bisa dibuka-tutup, melewati yang tunggal', () => {
  assert.equal(defaultOpenKey(groupWallets(accounts)), 'bank')
  /* Emas (9 jt) lebih besar tapi tunggal, jadi Saham yang terbuka. */
  assert.equal(defaultOpenKey(groupHoldings(holdings)), 'saham')
  assert.equal(defaultOpenKey(groupWallets([{ id: 1, name: 'Tunai', kind: 'tunai', balance: 1 }])), null)
  assert.equal(defaultOpenKey([]), null)
})

console.log(`\n${n} pemeriksaan lulus`)
