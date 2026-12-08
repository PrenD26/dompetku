/* Jenis investasi reksadana (NAV manual). Jalankan: `node tests/test-reksadana.mjs` */
import assert from 'node:assert/strict'
import { TYPE_LABEL, buildHoldings, hasQty, investKey, qtyText, unitLabel } from '../src/lib/finance/investasi.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const beli = (id, amount) => ({
  investment_id: id, kind: 'beli', quantity: 100, amount, fee: 0,
  occurred_on: '2026-12-01', created_at: '2026-12-01T00:00:00Z',
})

check('jenis reksadana punya label, satuan unit, dan NAV', () => {
  assert.equal(TYPE_LABEL.reksadana, 'Reksadana')
  assert.equal(hasQty('reksadana'), true)
  assert.equal(qtyText({ type: 'reksadana', qty: 100 }), '100 unit')
  assert.equal(unitLabel('reksadana'), 'NAV per unit')
})

check('identitas reksadana: nama + tempat beli', () => {
  assert.equal(investKey('reksadana', null, null, 'Sucorinvest', 'Bibit', false), 'reksadana|SUCORINVEST|bibit')
  assert.equal(investKey('reksadana', null, null, 'Sucorinvest', 'Bibit', true), null)
})

check('tanpa NAV, nilai memakai harga rata-rata transaksi', () => {
  const [h] = buildHoldings([{ id: 1, type: 'reksadana', name: 'Sucorinvest', current_price: 0 }], [beli(1, 500000)])
  assert.equal(h.price, 5000)
  assert.equal(h.value, 500000)
})

check('NAV terisi dipakai apa adanya', () => {
  const [h] = buildHoldings([{ id: 2, type: 'reksadana', name: 'Sucorinvest', current_price: 6200 }], [beli(2, 500000)])
  assert.equal(h.value, 620000)
  assert.equal(h.gain, 120000)
})

console.log(`\n${n} pemeriksaan lulus`)
