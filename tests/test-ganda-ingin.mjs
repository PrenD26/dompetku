import assert from 'node:assert/strict'
import { cariGanda } from '../src/lib/finance/ganda.js'
import { perluDitanya } from '../src/lib/finance/ingin.js'
import { parseBelanja } from '../src/lib/finance/simulasi.js'

const now = Date.parse('2026-12-31T06:00:00Z')
const lama = { kind: 'pengeluaran', amount: 25000, category_id: 'c1', occurred_on: '2026-12-31', occurred_time: '12:55', created_at: '2026-12-31T05:55:00Z' }
const baru = { kind: 'pengeluaran', amount: 25000, category_id: 'c1', occurred_on: '2026-12-31', occurred_time: '13:00' }
assert.ok(cariGanda([lama], baru, now))
assert.ok(cariGanda([{ ...lama, category_id: null }], baru, now))
assert.equal(cariGanda([{ ...lama, category_id: 'c2' }], baru, now), null)
assert.equal(cariGanda([{ ...lama, amount: 26000 }], baru, now), null)
assert.equal(cariGanda([{ ...lama, occurred_on: '2026-12-30' }], baru, now), null)
assert.equal(cariGanda([{ ...lama, occurred_time: '08:00', created_at: '2026-12-31T01:00:00Z' }], baru, now), null)
assert.equal(cariGanda([{ ...lama, kind: 'transfer' }], { ...baru, kind: 'transfer' }, now), null)

const x = { id: 'a', name: 'sepatu', price: 600000 }
assert.equal(perluDitanya([{ ...x, since: '2026-12-24' }], '2026-12-31').length, 1)
assert.equal(perluDitanya([{ ...x, since: '2026-12-25' }], '2026-12-31').length, 0)

/* Teks yang dipakai tombol "Aman gak?" terbaca kembali dengan nominal yang sama. */
assert.equal(parseBelanja('beli sepatu lari 600000')?.amount, 600000)

console.log('catatan ganda dan daftar keinginan: lolos')
