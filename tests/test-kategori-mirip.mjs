import assert from 'node:assert/strict'
import { findSimilar, mergeDuplicates, mergeTargets } from '../src/lib/finance/kategoriMirip.js'
const c = (id, name) => ({ id, name, kind: 'pengeluaran' })
const list = [c(1, 'Makan & minum'), c(2, 'Belanja'), c(3, 'Transportasi'), c(4, 'Kesehatan')]
const level = (n) => findSimilar(list, 'pengeluaran', n)?.level ?? null
for (const n of ['makan dan minum', 'Minum & Makanan', 'transport', ' BELANJA ']) assert.equal(level(n), 'sama', n)
for (const n of ['Makan', 'Belanja harian', 'Kesehtaan']) assert.equal(level(n), 'mirip', n)
for (const n of ['Hobi', 'Sewa', '']) assert.equal(level(n), null, n)
/* Kategori yang diarsipkan tidak jadi penahan kemiripan kategori aktif. */
const arch = { id: 5, name: 'Tagihan Air', kind: 'pengeluaran', archived_at: '2026-12-01' }
assert.equal(findSimilar([...list, arch], 'pengeluaran', 'tagihan air', 99), null)
assert.equal(findSimilar([arch], 'pengeluaran', 'tagihan air', 99), null)
/* Dipulihkan = aktif lagi, jadi tetap tak boleh menggandakan kategori aktif sejenis. */
assert.equal(findSimilar([...list, { id: 5, name: 'Tagihan Air', kind: 'pengeluaran' }], 'pengeluaran', 'tagihan air', 99)?.level, 'sama')
const out = mergeDuplicates({ categories: [c(9, 'Transport'), c(10, 'Hobi')], transactions: [{ category_id: 9 }] }, list)
assert.deepEqual(out.categories.map((x) => x.id), [10])
assert.equal(out.transactions[0].category_id, 3)
const target = { id: 1, name: 'Makan', kind: 'pengeluaran' }
assert.deepEqual(
  mergeTargets([
    { id: 1, kind: 'pengeluaran' },
    { id: 2, kind: 'pemasukan' },
    { id: 3, kind: 'pengeluaran', archived_at: '2026-12-01' },
    { id: 4, kind: 'pengeluaran' },
  ], target).map((x) => x.id),
  [4],
)
console.log('ok kategori mirip')
