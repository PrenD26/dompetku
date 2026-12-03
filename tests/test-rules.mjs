/* Uji aturan kategori otomatis. Jalankan: node tests/test-rules.mjs */
import assert from 'node:assert/strict'
import {
  learnRules, mergeRules, merchantKey, noteTokens, suggestCategory,
} from '../supabase/functions/_shared/chat/rules.js'
import { parseChat } from '../supabase/functions/_shared/chat/parse.js'

const M = 'c-makan'
const T = 'c-transport'
const F = 'c-tagihan'

/* Normalisasi membuang nomor referensi, tanggal, dan kata mutasi bank. */
{
  assert.deepEqual(noteTokens('TRSF INDOMARET 1234 21/11/2026'), ['indomaret'])
  assert.equal(merchantKey('INDOMARET JAKARTA'), merchantKey('JAKARTA INDOMARET'))
  assert.equal(merchantKey('123 456'), '')
}

/* Belajar: dua kemunculan cukup, satu kemunculan tidak. */
{
  const txs = [
    { kind: 'pengeluaran', note: 'INDOMARET 111', category_id: M },
    { kind: 'pengeluaran', note: 'INDOMARET 222', category_id: M },
    { kind: 'pengeluaran', note: 'GRAB 333', category_id: T },
  ]
  const rules = learnRules(txs)
  assert.equal(rules.length, 1)
  assert.equal(rules[0].key, 'indomaret')
  assert.equal(rules[0].categoryId, M)
  assert.equal(rules[0].count, 2)
}

/* Saran hanya untuk merchant yang dikenal, jenis yang sama. */
{
  const rules = learnRules([
    { kind: 'pengeluaran', note: 'INDOMARET 1', category_id: M },
    { kind: 'pengeluaran', note: 'INDOMARET 2', category_id: M },
  ])
  assert.equal(suggestCategory('belanja INDOMARET 999', 'pengeluaran', rules), M)
  assert.equal(suggestCategory('INDOMARET 999', 'pemasukan', rules), null)
  assert.equal(suggestCategory('ALFAMART 999', 'pengeluaran', rules), null)
  assert.equal(suggestCategory('', 'pengeluaran', rules), null)
}

/* Riwayat bercampur: kategori harus dominan dan tidak seri. */
{
  const tie = learnRules([
    { kind: 'pengeluaran', note: 'TOKOPEDIA 1', category_id: M },
    { kind: 'pengeluaran', note: 'TOKOPEDIA 2', category_id: T },
  ])
  assert.equal(tie.length, 0)
  assert.equal(suggestCategory('TOKOPEDIA 3', 'pengeluaran', tie), null)

  const mixed = learnRules([
    { kind: 'pengeluaran', note: 'PLN 1', category_id: F },
    { kind: 'pengeluaran', note: 'PLN 2', category_id: F },
    { kind: 'pengeluaran', note: 'PLN 3', category_id: F },
    { kind: 'pengeluaran', note: 'PLN 4', category_id: M },
  ])
  assert.equal(suggestCategory('PLN 5', 'pengeluaran', mixed), F)
}

/* Kunci lebih spesifik menang; dua aturan seri beda kategori = ragu. */
{
  const rules = [
    { kind: 'pengeluaran', key: 'indomaret', categoryId: M, count: 9 },
    { kind: 'pengeluaran', key: 'indomaret jakarta', categoryId: T, count: 2 },
  ]
  assert.equal(suggestCategory('INDOMARET JAKARTA 55', 'pengeluaran', rules), T)

  const ambiguous = [
    { kind: 'pengeluaran', key: 'alfamart', categoryId: M, count: 2 },
    { kind: 'pengeluaran', key: 'alfamart', categoryId: T, count: 2 },
  ]
  assert.equal(suggestCategory('ALFAMART 1', 'pengeluaran', ambiguous), null)
}

/* min lebih rendah dipakai impor; merge menjumlahkan kemunculan. */
{
  const one = learnRules([{ kind: 'pengeluaran', note: 'NETFLIX 1', category_id: F }], { min: 1 })
  assert.equal(one.length, 1)
  const merged = mergeRules(one, one)
  assert.equal(merged.length, 1)
  assert.equal(merged[0].count, 2)
}

/* Titik sambung: parser chat memakai aturan hanya bila nama kategori tidak
   ditulis utuh. */
{
  const ctx = {
    accounts: [{ id: 'a1', name: 'Tunai', kind: 'tunai' }],
    categories: [],
    rules: learnRules([
      { kind: 'pengeluaran', note: 'INDOMARET 1', category_id: M },
      { kind: 'pengeluaran', note: 'INDOMARET 2', category_id: M },
    ]),
  }
  const p = parseChat('-25000 INDOMARET 99', ctx)
  assert.equal(p.type, 'transaction')
  assert.equal(p.categoryId, M)
  assert.equal(parseChat('-25000 sesuatu', ctx).categoryId, null)
}

console.log('test-rules: ok')
