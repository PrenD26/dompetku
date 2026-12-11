/* Wallet berinduk (kantong satu bank) tanpa browser: `node tests/test-wallet-induk.mjs` */
import assert from 'node:assert/strict'
import { groupByInduk, mergeInduk, orderByInduk, indukKey, kantongName, planInduk } from '../src/lib/finance/walletInduk.js'
import { groupWallets } from '../src/lib/finance/wealthGroups.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

const accounts = [
  { id: 'a', name: 'Dompet', kind: 'tunai', balance: 50000, induk: null },
  { id: 'b', name: 'Krom · Tabungan Utama', kind: 'bank', balance: 136020, induk: 'Krom' },
  { id: 'c', name: 'BCA', kind: 'bank', balance: 2000000, induk: null },
  { id: 'd', name: 'Krom · Tumbas Rokok', kind: 'bank', balance: '3307493', induk: 'krom' },
  { id: 'e', name: 'Jago · Pocket', kind: 'bank', balance: 10, induk: 'Jago' },
]

check('kunci induk tak peduli huruf besar dan tanda baca', () => {
  assert.equal(indukKey(' Krom '), indukKey('KROM'))
  assert.equal(indukKey('Bank-Jago'), indukKey('bank jago'))
})

check('induk ditempel dari baris accounts', () => {
  const m = mergeInduk([{ id: 'x', name: 'A', balance: 1 }, { id: 'y', name: 'B', balance: 2 }], [{ id: 'x', induk: 'Krom' }])
  assert.deepEqual(m.map((a) => a.induk), ['Krom', null])
  assert.deepEqual(mergeInduk(undefined, undefined), [])
})

check('dua wallet atau lebih seinduk jadi satu kelompok; yang sendirian tetap wallet biasa', () => {
  const g = groupByInduk(accounts)
  assert.deepEqual(g.map((e) => e.type), ['wallet', 'induk', 'wallet', 'wallet'])
  const k = g[1]
  assert.equal(k.name, 'Krom')
  assert.deepEqual(k.items.map((a) => a.id), ['b', 'd'])
  assert.equal(k.total, 136020 + 3307493)
})

check('kelompok menempati posisi anggota pertamanya; urutan lain tetap', () => {
  assert.deepEqual(orderByInduk(accounts).map((a) => a.id), ['a', 'b', 'd', 'c', 'e'])
  assert.deepEqual(groupByInduk([]), [])
  assert.deepEqual(groupByInduk(), [])
})

check('Total Kekayaan: kantong satu bank jadi satu baris, jumlah tetap sama', () => {
  const g = groupWallets(accounts)
  const bank = g.find((x) => x.key === 'bank')
  assert.deepEqual(bank.items.map((a) => a.name), ['Krom', 'BCA', 'Jago · Pocket'])
  assert.equal(bank.items[0].sub, '2 kantong')
  assert.equal(g.reduce((s, x) => s + x.total, 0), accounts.reduce((s, a) => s + Number(a.balance), 0))
})

check('tanpa induk, pengelompokan Total Kekayaan tidak berubah', () => {
  const plain = accounts.map((a) => ({ ...a, induk: null }))
  assert.equal(groupWallets(plain).find((x) => x.key === 'bank').items.length, 4)
})

/* ---------- Fase 1: induk_id (wallet utama = induk) ---------- */
const nested = [
  { id: 'cash', name: 'Dompet', kind: 'tunai', balance: 100000, induk_id: null },
  { id: 'bca', name: 'BCA', kind: 'bank', balance: 1000000, induk_id: null },
  { id: 'belanja', name: 'Uang belanja', kind: 'tunai', balance: 40000, induk_id: 'cash' },
  { id: 'lib', name: 'BCA · Liburan', kind: 'bank', balance: 500000, induk_id: 'bca' },
  { id: 'jago', name: 'Jago', kind: 'bank', balance: 7, induk_id: null },
]

check('induk_id: wallet utama jadi induk, kantong di belakangnya, termasuk tunai', () => {
  const g = groupByInduk(nested)
  assert.deepEqual(g.map((e) => e.type), ['induk', 'induk', 'wallet'])
  assert.equal(g[0].main.id, 'cash')
  assert.deepEqual(g[0].items.map((a) => a.id), ['cash', 'belanja'])
  assert.deepEqual(g[0].kantong.map((a) => a.id), ['belanja'])
  assert.equal(g[1].name, 'BCA')
  assert.equal(g[1].total, 1500000)
  assert.deepEqual(orderByInduk(nested).map((a) => a.id), ['cash', 'belanja', 'bca', 'lib', 'jago'])
})

check('induk_id: kantong yang induknya diarsipkan tampil sebagai wallet biasa', () => {
  const g = groupByInduk(nested.filter((a) => a.id !== 'bca'))
  assert.deepEqual(g.map((e) => (e.type === 'wallet' ? e.wallet.id : e.key)), ['id:cash', 'lib', 'jago'])
})

check('induk_id menang atas teks induk lama; sisa teks tetap dikelompokkan', () => {
  const mix = [
    { id: 'm', name: 'Krom · Tabungan Utama', kind: 'bank', balance: 1, induk: 'Krom', induk_id: null },
    { id: 'k1', name: 'Krom · Rokok', kind: 'bank', balance: 2, induk: 'Krom', induk_id: 'm' },
    { id: 'x', name: 'Seabank · A', kind: 'bank', balance: 3, induk: 'SeaBank', induk_id: null },
    { id: 'y', name: 'Seabank · B', kind: 'bank', balance: 4, induk: 'seabank', induk_id: null },
  ]
  const g = groupByInduk(mix)
  assert.deepEqual(g.map((e) => e.key), ['id:m', 'seabank'])
  assert.equal(g[0].name, 'Krom')
  assert.equal(g[1].main, null)
})

check('nama kantong di dalam kelompok tanpa awalan bank', () => {
  assert.equal(kantongName({ name: 'Krom · Tumbas Rokok' }, 'Krom'), 'Tumbas Rokok')
  assert.equal(kantongName({ name: 'Uang belanja' }, 'Dompet'), 'Uang belanja')
  assert.equal(kantongName({ name: 'BRI · Gaji' }, 'Krom'), 'BRI · Gaji')
})

check('impor berkantong: kantong utama jadi induk', () => {
  const plan = planInduk([{ id: 'p1', name: 'Tumbas Rokok' }, { id: 'p0', name: 'Tabungan Utama' }, { id: 'p2', name: 'Liburan' }], [], 'Krom')
  assert.deepEqual(plan, { mainId: 'p0', kantongIds: ['p1', 'p2'] })
})

check('impor berkantong: wallet bernama bank yang sudah ada jadi induk', () => {
  const plan = planInduk([{ id: 'p1', name: 'Liburan' }], [{ id: 'w', name: 'blu', induk_id: null }], 'blu')
  assert.deepEqual(plan, { mainId: 'w', kantongIds: ['p1'] })
})

check('impor berkantong: wallet yang sudah berinduk tidak diubah', () => {
  const accts = [{ id: 'p1', name: 'A', induk_id: 'zz' }, { id: 'p2', name: 'B', induk_id: null }]
  assert.deepEqual(planInduk([{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }], accts, ''), null)
  assert.equal(planInduk([], [], 'X'), null)
})

check('induk_id ikut ditempel dari baris accounts', () => {
  const m = mergeInduk([{ id: 'x' }], [{ id: 'x', induk: null, induk_id: 'y' }])
  assert.equal(m[0].induk_id, 'y')
})

console.log(`OK — ${n} pemeriksaan`)
