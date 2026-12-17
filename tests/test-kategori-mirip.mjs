import assert from 'node:assert/strict'
import { findSimilar, mergeDuplicates } from '../src/lib/finance/kategoriMirip.js'
const c = (id, name) => ({ id, name, kind: 'pengeluaran' })
const list = [c(1, 'Makan & minum'), c(2, 'Belanja'), c(3, 'Transportasi'), c(4, 'Kesehatan')]
const level = (n) => findSimilar(list, 'pengeluaran', n)?.level ?? null
for (const n of ['makan dan minum', 'Minum & Makanan', 'transport', ' BELANJA ']) assert.equal(level(n), 'sama', n)
for (const n of ['Makan', 'Belanja harian', 'Kesehtaan']) assert.equal(level(n), 'mirip', n)
for (const n of ['Hobi', 'Sewa', '']) assert.equal(level(n), null, n)
const out = mergeDuplicates({ categories: [c(9, 'Transport'), c(10, 'Hobi')], transactions: [{ category_id: 9 }] }, list)
assert.deepEqual(out.categories.map((x) => x.id), [10])
assert.equal(out.transactions[0].category_id, 3)
console.log('ok kategori mirip')
