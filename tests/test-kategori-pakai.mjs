/* Pemakaian kategori + saran arsip. Jalankan: `node tests/test-kategori-pakai.mjs` */
import assert from 'node:assert/strict'
import { pemakaian, terakhirLabel, selisihHari, menganggur } from '../src/lib/finance/kategoriPakai.js'

const check = (name, fn) => { fn(); console.log('ok', name) }
const TODAY = '2026-12-20'

check('pemakaian: hitung dan tanggal terakhir, id angka/teks disamakan', () => {
  const u = pemakaian([
    { category_id: 1, occurred_on: '2026-12-01' },
    { category_id: '1', occurred_on: '2026-12-10' },
    { category_id: 2, occurred_on: '2026-01-05' },
    { category_id: null, occurred_on: '2026-12-19' },
  ])
  assert.deepEqual(u.get('1'), { count: 2, last: '2026-12-10' })
  assert.equal(u.get('2').count, 1)
  assert.equal(u.size, 2)
  assert.equal(pemakaian(null).size, 0)
})

check('selisihHari', () => {
  assert.equal(selisihHari('2026-12-19', TODAY), 1)
  assert.equal(selisihHari('2026-12-21', TODAY), 0)
  assert.equal(selisihHari('', TODAY), null)
})

check('terakhirLabel', () => {
  assert.equal(terakhirLabel('2026-12-20', TODAY), 'hari ini')
  assert.equal(terakhirLabel('2026-12-19', TODAY), 'kemarin')
  assert.equal(terakhirLabel('2026-12-15', TODAY), '5 hari lalu')
  assert.equal(terakhirLabel('2026-11-29', TODAY), '3 minggu lalu')
  assert.equal(terakhirLabel('2026-08-20', TODAY), '4 bulan lalu')
  assert.equal(terakhirLabel('2024-12-01', TODAY), '2 tahun lalu')
  assert.equal(terakhirLabel('', TODAY), '')
})

check('menganggur: hanya buatan sendiri, aktif, bukan sistem; batas 90 hari', () => {
  const cats = [
    { id: 1, user_id: 'u', name: 'Lama', kind: 'pengeluaran' },
    { id: 2, user_id: 'u', name: 'Baru dipakai', kind: 'pengeluaran' },
    { id: 3, user_id: null, name: 'Bawaan', kind: 'pengeluaran' },
    { id: 4, user_id: 'u', name: 'Arsip', archived_at: '2026-01-01' },
    { id: 5, user_id: 'u', name: 'Tak pernah, tua', created_at: '2026-06-01T00:00:00Z' },
    { id: 6, user_id: 'u', name: 'Tak pernah, baru', created_at: '2026-12-01T00:00:00Z' },
    { id: 7, user_id: 'u', name: 'Tak pernah, tanpa tanggal buat' },
    { id: 8, user_id: 'u', name: 'Tepat 90 hari' },
  ]
  const u = pemakaian([
    { category_id: 1, occurred_on: '2026-03-01' },
    { category_id: 2, occurred_on: '2026-12-10' },
    { category_id: 3, occurred_on: '2025-01-01' },
    { category_id: 8, occurred_on: '2026-09-21' },
  ])
  assert.deepEqual(menganggur(cats, u, TODAY).map((c) => c.id), [1, 5, 8])
})
