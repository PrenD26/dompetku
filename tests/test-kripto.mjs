/* Pencatatan jual beli crypto. Jalankan: `node tests/test-kripto.mjs` */
import assert from 'node:assert/strict'
import {
  TYPE_LABEL, buildHoldings, hasQty, investKey, marketKey, qtyText, unitLabel, summarize, allSales,
  toCoinQty, coinInput, COIN_QTY, totalOf,
} from '../src/lib/finance/investasi.js'
import { buyPreset, canBuy, heldSets, positionOf } from '../src/lib/pasar/pasar.js'
import { cryptoHeld, priceChanges } from '../src/lib/pasar/cryptoSync.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
let seq = 0
const trade = (id, kind, quantity, amount, on = '2026-12-01', fee = 0) => ({
  investment_id: id, kind, quantity, amount, fee,
  occurred_on: on, created_at: `2026-12-01T00:00:${String(seq++).padStart(2, '0')}Z`,
})
const coin = (id, name, price = 0, extra = {}) => ({ id, type: 'crypto', name, current_price: price, ...extra })

check('crypto punya label, satuan koin, dan jumlah berbasis koin', () => {
  assert.equal(TYPE_LABEL.crypto, 'Crypto')
  assert.equal(hasQty('crypto'), true)
  assert.equal(unitLabel('crypto'), 'Harga per koin')
  assert.equal(qtyText({ type: 'crypto', name: 'btc', qty: 0.00512345 }), '0,00512345 BTC')
})

check('jumlah koin: koma atau titik, maksimal 8 desimal', () => {
  assert.equal(toCoinQty('0,005'), 0.005)
  assert.equal(toCoinQty('0.00000001'), 1e-8)
  assert.equal(toCoinQty('2'), 2)
  assert.equal(toCoinQty('0,000000001'), 0)
  assert.equal(toCoinQty('abc'), 0)
  assert.equal(toCoinQty(''), 0)
  assert.equal(COIN_QTY.test('1,5'), true)
  assert.equal(COIN_QTY.test('1,'), false)
})

check('jumlah koin ditulis ulang tanpa notasi ilmiah', () => {
  assert.equal(coinInput(1e-7), '0,0000001')
  assert.equal(coinInput(0.5), '0,5')
  assert.equal(coinInput(3), '3')
  assert.equal(coinInput('0.00500000'), '0,005')
})

check('identitas crypto: kode + tempat beli, terpisah tidak digabung', () => {
  assert.equal(investKey('crypto', null, null, 'btc', 'Indodax', false), 'crypto|BTC|indodax')
  assert.equal(investKey('crypto', null, null, 'BTC', '', false), 'crypto|BTC|')
  assert.equal(investKey('crypto', null, null, 'BTC', '', true), null)
})

check('crypto tidak ikut harga otomatis server (marketKey kosong)', () => {
  assert.equal(marketKey({ type: 'crypto', name: 'BTC' }), null)
})

check('beli lalu jual sebagian: rata-rata, modal, dan untung terealisasi', () => {
  const id = 'a'
  const s = summarize([
    trade(id, 'beli', 0.01, 10_000_000),
    trade(id, 'beli', 0.01, 12_000_000),
    trade(id, 'jual', 0.005, 6_500_000, '2026-12-02', 50_000),
  ])
  assert.ok(Math.abs(s.qty - 0.015) < 1e-12)
  assert.equal(s.cost, 16_500_000) // 22.000.000 - (rata-rata 1.100.000.000 × 0,005)
  assert.equal(s.realized, 950_000) // (6.500.000 - 50.000) - 5.500.000
  assert.equal(s.sales.length, 1)
})

check('jual semua koin pecahan: jumlah kembali tepat nol', () => {
  const id = 'b'
  const s = summarize([
    trade(id, 'beli', 0.1, 1_000_000),
    trade(id, 'beli', 0.2, 2_100_000),
    trade(id, 'jual', 0.3, 3_300_000, '2026-12-02'),
  ])
  assert.equal(s.qty, 0)
  assert.equal(s.cost, 0)
})

check('satoshi tunggal tetap tercatat sebagai kepemilikan', () => {
  const s = summarize([trade('c', 'beli', 1e-8, 1)])
  assert.equal(s.qty, 1e-8)
})

check('nilai aset = jumlah × harga; tanpa harga bernilai nol sampai harga masuk', () => {
  const [a, b] = buildHoldings(
    [coin('d', 'ETH', 40_000_000), coin('e', 'SHIB', 0)],
    [trade('d', 'beli', 0.5, 19_000_000), trade('e', 'beli', 1_000_000, 250_000)],
  )
  assert.equal(a.value, 20_000_000)
  assert.equal(a.gain, 1_000_000)
  assert.equal(b.value, 0)
})

check('koin murah: harga desimal tidak dibulatkan ke nol', () => {
  const [h] = buildHoldings([coin('f', 'PEPE', 0.19)], [trade('f', 'beli', 5_000_000, 900_000)])
  assert.equal(h.value, 950_000)
})

check('total crypto terpisah dari jenis lain', () => {
  const hs = buildHoldings(
    [coin('g', 'BTC', 1_000_000_000), { id: 'h', type: 'saham', name: 'BBCA', current_price: 10_000 }],
    [trade('g', 'beli', 0.001, 900_000), trade('h', 'beli', 100, 900_000)],
  )
  assert.equal(totalOf(hs, 'crypto'), 1_000_000)
  assert.equal(totalOf(hs, 'saham'), 1_000_000)
  assert.equal(totalOf(hs), 2_000_000)
})

check('riwayat jual membawa jenis crypto', () => {
  const hs = buildHoldings([coin('i', 'BTC', 1)], [trade('i', 'beli', 1, 100), trade('i', 'jual', 0.5, 80, '2026-12-02')])
  const [sale] = allSales(hs)
  assert.equal(sale.type, 'crypto')
  assert.equal(sale.name, 'BTC')
})

check('Jelajahi: crypto bisa dibeli, preset dan posisi memakai kode koin', () => {
  assert.equal(canBuy('crypto'), true)
  assert.equal(canBuy('indeks'), false)
  assert.deepEqual(buyPreset('crypto', 'BTC'), { type: 'crypto', name: 'BTC', label: 'BTC' })
  const hs = buildHoldings(
    [coin('j', 'btc', 1_000_000_000), coin('k', 'BTC', 1_000_000_000, { venue: 'Pintu' }), coin('l', 'ETH', 1)],
    [trade('j', 'beli', 0.001, 800_000), trade('k', 'beli', 0.002, 2_000_000), trade('l', 'beli', 1, 1)],
  )
  const pos = positionOf('crypto', 'BTC', hs)
  assert.ok(Math.abs(pos.qty - 0.003) < 1e-12)
  assert.equal(pos.cost, 2_800_000)
  assert.equal(positionOf('crypto', 'DOGE', hs), null)
  assert.deepEqual([...heldSets(hs).crypto].sort(), ['BTC', 'ETH'])
})

check('sinkron harga: hanya koin yang dimiliki dan harganya berubah', () => {
  const hs = buildHoldings(
    [coin('m', 'BTC', 1000, { price_source: 'transaksi' }), coin('n', 'ETH', 500, { price_source: 'auto' }), coin('o', 'DOGE', 5, { price_source: 'auto' })],
    [trade('m', 'beli', 1, 1000), trade('n', 'beli', 1, 500), trade('o', 'beli', 1, 5), trade('o', 'jual', 1, 5, '2026-12-02')],
  )
  const held = cryptoHeld(hs)
  assert.deepEqual(held.map((h) => h.code), ['BTC', 'ETH']) // DOGE sudah dijual semua
  const changes = priceChanges(held, { BTC: 1000, ETH: 500 })
  /* BTC harganya sama tetapi sumbernya belum "auto": ditulis sekali supaya berhenti dianggap manual. */
  assert.deepEqual(changes.map((c) => c.code), ['BTC'])
  assert.deepEqual(priceChanges(held, { BTC: 1100, ETH: 450 }).map((c) => [c.code, c.price]), [['BTC', 1100], ['ETH', 450]])
  assert.deepEqual(priceChanges(held, {}), [])
  assert.deepEqual(priceChanges(held, { BTC: NaN, ETH: 0 }), [])
})

console.log(`\n${n} pemeriksaan lulus`)
