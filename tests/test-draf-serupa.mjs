import assert from 'node:assert/strict'
import { simpanDraf, bacaDraf, tandaiSusulan, UMUR_DRAF } from '../src/lib/impor/draf.js'
import { cariSerupa, pakaiKategori } from '../src/lib/impor/serupa.js'

const mem = new Map()
const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) }
const r = (note, category_id, extra = {}) => ({ note, category_id, kind: 'pengeluaran', include: true, account_id: 'a', date: '2026-12-16', amount: 100, ...extra })
const lama = { account_id: 'a', occurred_on: '2026-12-16', amount: 100, note: 'Kopi' }

assert.equal(simpanDraf('u', { rows: [r('Kopi', 'x')] }, [lama], { storage, now: 0 }), true)
const d = bacaDraf('u', { storage, now: 1000 })
assert.equal(tandaiSusulan(d.rows, d.sudah, [lama])[0].include, true, 'catatan yang sudah ada waktu itu tidak dihitung')
assert.equal(tandaiSusulan(d.rows, d.sudah, [lama, lama])[0].duplicate, true)
assert.equal(bacaDraf('u', { storage, now: UMUR_DRAF + 1 }), null)
assert.equal(mem.size, 0)

const rows = [r('Listrik PLN', 'x'), r('Listrik PLN', 'y'), r('listrik pln 123', 'x'), r('Listrik PLN', 'y', { include: false }), r('Lain', 'y')]
assert.deepEqual(cariSerupa(rows, 0), [1])
assert.equal(pakaiKategori(rows, [1], 'x')[1].category_id, 'x')
const { gabungEdit, asalBaris } = await import('../src/lib/impor/gabungEdit.js')
const baca = (...list) => list.map((x, i) => ({ ...x, _k: i, asal: asalBaris(x) }))
const awal = baca(r('Toko', ''), r('Toko', ''))
awal[0] = { ...awal[0], category_id: 'x', note: 'Diedit', include: false }
const g = gabungEdit(awal, baca(r('Baru', '', { date: '2026-12-20' }), r('Toko', ''), r('Toko', '')))
assert.deepEqual(g.fresh, [0])
assert.equal(g.rows[1].note, 'Diedit')
assert.equal(g.rows[1].include, false)
assert.equal(g.rows[1]._k, 1)
assert.equal(g.rows[2].note, 'Toko')
console.log('OK')
