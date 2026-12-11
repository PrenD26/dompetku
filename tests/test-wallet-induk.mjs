/* Wallet berinduk (kantong satu bank) tanpa browser: `node tests/test-wallet-induk.mjs` */
import assert from 'node:assert/strict'
import { groupByInduk, mergeInduk, orderByInduk, indukKey } from '../src/lib/finance/walletInduk.js'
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

console.log(`OK — ${n} pemeriksaan`)
