/* Jenis investasi reksadana dan NAV otomatis. Jalankan: `node tests/test-reksadana.mjs` */
import assert from 'node:assert/strict'
import { TYPE_LABEL, buildHoldings, hasQty, investKey, qtyText, unitLabel } from '../src/lib/finance/investasi.js'
import { fundKey, matchFund, parseFunds, searchFunds } from '../src/lib/pasar/reksadana.js'
import { priceChanges, reksadanaHeld } from '../src/lib/pasar/reksadanaSync.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const beli = (id, amount) => ({
  investment_id: id, kind: 'beli', quantity: 100, amount, fee: 0,
  occurred_on: '2026-12-01', created_at: '2026-12-01T00:00:00Z',
})
const fund = (over = {}) => ({
  id: 'RD1', name: 'Danamas Stabil', nav: 5389.398, day: '2026-12-08',
  active: true, other: [], ...over,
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

check('daftar sumber: hanya reksa dana rupiah yang bernama dan ber-NAV', () => {
  const rows = parseFunds([
    { id: 'RD1', name: 'Danamas Stabil', nav: 5389.398, nav_date: '2026-12-08', active: true, currency: 'IDR' },
    { id: 'RD2', name: 'Tanpa NAV', nav: null, nav_date: null, active: true, currency: 'IDR' },
    { id: 'RD3', name: '  ', nav: 1000, nav_date: '2026-12-08', active: true, currency: 'IDR' },
    { id: 'RD4', name: 'Alias Fund', nav: '1234,5', nav_date: '2026-12-07', active: false,
      currency: 'IDR', other_names: ['Nama Lama', ''] },
    { id: 'RD5', name: 'Dollar Fund', nav: 1.09, nav_date: '2026-12-08', active: true, currency: 'USD' },
    { id: 'RD6', name: 'Tanpa Mata Uang', nav: 5000, nav_date: '2026-12-08', active: true },
  ])
  assert.deepEqual(rows.map((f) => f.id), ['RD1', 'RD4'])
  assert.equal(rows[0].nav, 5389.398)
  assert.equal(rows[1].nav, 1234.5)
  assert.equal(rows[1].active, false)
  assert.deepEqual(rows[1].other, ['Nama Lama'])
})

check('pencocokan nama: huruf, spasi, dan tanda baca diabaikan', () => {
  const rows = [fund()]
  assert.equal(fundKey('  DANAMAS   stabil! '), 'danamas stabil')
  assert.equal(matchFund(rows, 'danamas stabil')?.id, 'RD1')
  assert.equal(matchFund(rows, 'Danamas  Stabil.')?.id, 'RD1')
  assert.equal(matchFund(rows, 'Danamas'), null)
  assert.equal(matchFund(rows, ''), null)
})

check('pencocokan nama: alias lama ikut dikenali', () => {
  const rows = [fund({ other: ['Danamas Stabil II'] })]
  assert.equal(matchFund(rows, 'Danamas Stabil II')?.id, 'RD1')
})

check('nama sama: yang aktif didahulukan, yang benar-benar kembar tidak ditebak', () => {
  const rows = [
    fund({ id: 'lama', active: false, day: '2024-01-01' }),
    fund({ id: 'baru', active: true, day: '2026-12-08' }),
  ]
  assert.equal(matchFund(rows, 'Danamas Stabil')?.id, 'baru')
  const ties = [fund({ id: 'a' }), fund({ id: 'b' })]
  assert.equal(matchFund(ties, 'Danamas Stabil'), null)
})

check('pencarian: nama persis di atas, lalu awalan, lalu seluruh kata', () => {
  const rows = [
    fund({ id: 'a', name: 'Mandiri Investa Dana Utama Kelas A' }),
    fund({ id: 'b', name: 'Mandiri Investa Pasar Uang' }),
    fund({ id: 'c', name: 'Danamas Stabil' }),
    fund({ id: 'd', name: 'Pasar Uang Prima', active: false }),
  ]
  assert.deepEqual(searchFunds(rows, 'Danamas Stabil').map((f) => f.id), ['c'])
  assert.deepEqual(searchFunds(rows, 'Mandiri Investa').map((f) => f.id), ['b', 'a'])
  assert.deepEqual(searchFunds(rows, 'pasar uang').map((f) => f.id), ['b', 'd'])
  assert.deepEqual(searchFunds(rows, 'd'), [])
})

check('sinkron harga: hanya reksadana yang dimiliki', () => {
  const hs = buildHoldings(
    [{ id: 'x', type: 'reksadana', name: 'Danamas Stabil', current_price: 5000 },
      { id: 'y', type: 'reksadana', name: 'Sudah Dijual', current_price: 1000 },
      { id: 'z', type: 'saham', name: 'BBCA', current_price: 9000 }],
    [beli('x', 500000), beli('y', 100000), { ...beli('y', 100000), kind: 'jual', quantity: 100, occurred_on: '2026-12-02' }],
  )
  assert.deepEqual(reksadanaHeld(hs).map((h) => h.name), ['Danamas Stabil'])
})

check('sinkron harga: NAV baru ditulis; yang sama pada tanggal sama dilewati', () => {
  const rows = [fund()]
  const day = '2026-12-09'
  const held = [{ id: 'x', name: 'Danamas Stabil', price: 5000, source: 'manual', day: '' }]
  assert.deepEqual(priceChanges(held, rows, day), [
    { id: 'x', name: 'Danamas Stabil', fund: 'Danamas Stabil', price: 5389.398, day: '2026-12-08' },
  ])
  assert.deepEqual(priceChanges([{ ...held[0], price: 5389.398, source: 'auto', day: '2026-12-08' }], rows, day), [])
  /* Tanggal NAV berganti walau angkanya kebetulan sama: tetap ditulis supaya umur harga benar. */
  assert.equal(priceChanges([{ ...held[0], price: 5389.398, source: 'auto', day: '2026-12-07' }], rows, day).length, 1)
  /* Sumbernya masih manual walau angkanya sama: sekali tulis supaya berhenti dianggap manual. */
  assert.equal(priceChanges([{ ...held[0], price: 5389.398, source: 'manual', day: '2026-12-08' }], rows, day).length, 1)
})

check('sinkron harga: NAV kedaluwarsa tidak menimpa harga pengguna', () => {
  const held = [{ id: 'x', name: 'Danamas Stabil', price: 5000, source: 'manual', day: '' }]
  const old = [fund({ day: '2018-01-25' })]
  assert.deepEqual(priceChanges(held, old, '2026-12-09'), [])
  /* Tepat di batas 45 hari masih dianggap terbit. */
  assert.equal(priceChanges(held, [fund({ day: '2026-10-25' })], '2026-12-09').length, 1)
  assert.deepEqual(priceChanges(held, [fund({ day: '' })], '2026-12-09'), [])
})

check('sinkron harga: nama tak dikenal atau NAV kosong tidak menyentuh aset', () => {
  const held = [{ id: 'x', name: 'Produk Antah Berantah', price: 0, source: 'manual', day: '' }]
  assert.deepEqual(priceChanges(held, [fund()], '2026-12-09'), [])
  assert.deepEqual(priceChanges([{ ...held[0], name: 'Danamas Stabil' }], [fund({ nav: 0 })], '2026-12-09'), [])
  assert.deepEqual(priceChanges([{ ...held[0], name: 'Danamas Stabil' }], [], '2026-12-09'), [])
})

console.log(`\n${n} pemeriksaan lulus`)
