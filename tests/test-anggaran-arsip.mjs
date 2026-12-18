/* Peringatan anggaran tidak muncul untuk kategori yang diarsipkan. Jalankan: `node tests/test-anggaran-arsip.mjs` */
import assert from 'node:assert/strict'
import { pendingAlerts } from '../src/lib/finance/anggaranAlert.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

const cycle = { start: '2026-12-01' }
const budgets = [{ category_id: 'a', amount: 100 }, { category_id: 'b', amount: 100 }]
const spent = { a: 120, b: 90 }
const cats = (extra = {}) => [{ id: 'a', name: 'Makan', ...extra }, { id: 'b', name: 'Hiburan' }]

check('kategori aktif tetap diperingatkan', () => {
  const r = pendingAlerts({ budgets, spent, categories: cats(), cycle })
  assert.deepEqual(r.alerts.map((a) => a.name), ['Makan', 'Hiburan'])
})

check('kategori arsip dilewati: tanpa peringatan dan tanpa kunci terkirim', () => {
  const r = pendingAlerts({ budgets, spent, categories: cats({ archived_at: '2026-12-10T00:00:00Z' }), cycle })
  assert.deepEqual(r.alerts.map((a) => a.name), ['Hiburan'])
  assert.ok(r.keys.every((k) => !k.includes(':a:')), 'tidak menandai kategori arsip sebagai sudah diperingatkan')
})

check('dipulihkan: peringatan muncul lagi karena belum pernah dikirim', () => {
  const r = pendingAlerts({ budgets, spent, categories: cats({ archived_at: null }), cycle, seen: [] })
  assert.equal(r.alerts[0].name, 'Makan')
})

console.log(`\n${n} tes lulus`)
