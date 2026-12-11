/* Bahan halaman Rencana: `node tests/test-rencana.mjs` */
import assert from 'node:assert/strict'
import { orderGoals, ringkas, sisaSiklus, statusOf, topRows } from '../src/lib/finance/rencana.js'
import { openLayers } from '../src/lib/view/history.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

check('nominal ringkas: jutaan, ribuan, miliar', () => {
  assert.equal(ringkas(1450000), '1,45 jt')
  assert.equal(ringkas(1200000), '1,2 jt')
  assert.equal(ringkas(5000000), '5 jt')
  assert.equal(ringkas(12000000), '12 jt')
  assert.equal(ringkas(1150000), '1,15 jt')
  assert.equal(ringkas(450000), '450 rb')
  assert.equal(ringkas(800000), '800 rb')
  assert.equal(ringkas(123500), '123,5 rb')
  assert.equal(ringkas(2500000000), '2,5 M')
})

check('nominal ringkas: batas dan nilai kecil', () => {
  assert.equal(ringkas(0), '0')
  assert.equal(ringkas(null), '0')
  assert.equal(ringkas(750), '750')
  assert.equal(ringkas(1000), '1 rb')
  assert.equal(ringkas(999960), '1 jt', 'tidak pernah "1000 rb"')
  assert.equal(ringkas(-450000), '−450 rb')
})

check('status baris anggaran', () => {
  assert.equal(statusOf(121), 'bad')
  assert.equal(statusOf(100), 'bad')
  assert.equal(statusOf(80), 'warn')
  assert.equal(statusOf(79.9), null)
  assert.equal(statusOf(0), null)
})

check('tiga kategori teratas dan penanda perlu perhatian', () => {
  const rows = [{ pct: 121 }, { pct: 80 }, { pct: 56 }, { pct: 20 }, { pct: 5 }]
  const out = topRows(rows)
  assert.equal(out.shown.length, 3)
  assert.equal(out.alarming, true)
  assert.equal(topRows([{ pct: 50 }, { pct: 10 }]).alarming, false)
  assert.deepEqual(topRows([]), { shown: [], alarming: false })
})

check('sisa siklus: aman per hari sama dengan mockup', () => {
  const s = sisaSiklus(6000000, 3660000, 19)
  assert.equal(s.left, 2340000)
  assert.equal(s.perDay, 123157)
  assert.equal(s.over, false)
  assert.equal(Math.round(s.pct), 61)
})

check('sisa siklus: lewat batas dan tanpa anggaran', () => {
  const o = sisaSiklus(1000000, 1300000, 5)
  assert.equal(o.over, true)
  assert.equal(o.left, -300000)
  assert.equal(o.perDay, 0)
  const z = sisaSiklus(0, 0, 0)
  assert.equal(z.pct, 0)
  assert.equal(z.days, 1)
})

check('urutan tujuan: belum tercapai dulu, target terdekat dulu, tercapai terakhir', () => {
  const goals = [
    { id: 'a', target_amount: 1000, saved: 1000, target_date: '2026-12-01' },
    { id: 'b', target_amount: 5000, saved: 100 },
    { id: 'c', target_amount: 5000, saved: 100, target_date: '2027-03-01' },
    { id: 'd', target_amount: 5000, saved: 100, target_date: '2027-01-01' },
    { id: 'e', target_amount: 5000, saved: 100 },
  ]
  assert.deepEqual(orderGoals(goals).map((g) => g.id), ['d', 'c', 'b', 'e', 'a'])
  assert.deepEqual(orderGoals([]), [])
})

check('lapisan sub-halaman Rencana ikut dihitung saat pindah menu', () => {
  globalThis.history = { state: { sub: true, view: true } }
  assert.equal(openLayers(), 2)
  globalThis.history = { state: { sub: true } }
  assert.equal(openLayers(), 1)
  delete globalThis.history
})

console.log(`${n} pengecekan lulus`)
