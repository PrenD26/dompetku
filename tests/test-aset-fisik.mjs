/* Aset fisik (properti, kendaraan, barang berharga) dan perhiasan emas.
   Jalankan: `node tests/test-aset-fisik.mjs` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  TYPE_LABEL, ASET_FISIK, isAsetFisik, groupKeyOf, totalOf, buildHoldings,
  priceStale, unitLabel, hasQty,
} from '../src/lib/finance/investasi.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const beli = (id, amount, qty = 1) => ({
  investment_id: id, kind: 'beli', quantity: qty, amount, fee: 0,
  occurred_on: '2026-12-01', created_at: '2026-12-01T00:00:00Z',
})
const inv = (over = {}) => ({
  id: 'x', type: 'properti', name: 'Rumah Bandung', current_price: 0,
  price_source: 'manual', price_updated_at: '2025-01-01', ...over,
})

check('tiga jenis aset fisik punya label dan tanpa jumlah berjalan', () => {
  assert.equal(TYPE_LABEL.properti, 'Properti')
  assert.equal(TYPE_LABEL.kendaraan, 'Kendaraan')
  assert.equal(TYPE_LABEL.barang, 'Barang berharga')
  assert.deepEqual(ASET_FISIK, ['properti', 'kendaraan', 'barang'])
  for (const t of ASET_FISIK) assert.equal(hasQty(t), false)
  assert.equal(unitLabel('properti'), 'Nilai aset')
})

check('isAsetFisik: properti/kendaraan/barang dan emas perhiasan; emas batangan bukan', () => {
  for (const t of ASET_FISIK) assert.equal(isAsetFisik({ type: t }), true)
  assert.equal(isAsetFisik({ type: 'emas', subtype: 'perhiasan' }), true)
  assert.equal(isAsetFisik({ type: 'emas', subtype: 'perhiasan', jewelry: true }), true)
  assert.equal(isAsetFisik({ type: 'emas', subtype: 'batangan' }), false)
  assert.equal(isAsetFisik({ type: 'saham' }), false)
  assert.equal(isAsetFisik(null), false)
})

check('groupKeyOf: semua aset fisik memakai satu kelompok, emas batangan tetap emas', () => {
  assert.equal(groupKeyOf({ type: 'properti' }), 'aset-fisik')
  assert.equal(groupKeyOf({ type: 'kendaraan' }), 'aset-fisik')
  assert.equal(groupKeyOf({ type: 'barang' }), 'aset-fisik')
  assert.equal(groupKeyOf({ type: 'emas', subtype: 'perhiasan' }), 'aset-fisik')
  assert.equal(groupKeyOf({ type: 'emas', subtype: 'batangan' }), 'emas')
  assert.equal(groupKeyOf({ type: 'saham' }), 'saham')
})

check('nilai awal aset manual memakai modal bila current_price belum terisi', () => {
  const [h] = buildHoldings([inv()], [beli('x', 500000)])
  assert.equal(h.price, 500000)
  assert.equal(h.value, 500000)
  assert.equal(h.gain, 0)
})

check('nilai aset manual yang sudah diperbarui memakai current_price', () => {
  const [h] = buildHoldings([inv({ current_price: 750000 })], [beli('x', 500000)])
  assert.equal(h.value, 750000)
  assert.equal(h.gain, 250000)
})

check('harga aset fisik tidak pernah basi', () => {
  assert.equal(priceStale(inv()), false)
  assert.equal(priceStale(inv({ type: 'emas', subtype: 'perhiasan' })), false)
})

check('totalOf: aset fisik terpisah dari emas batangan dan tidak dihitung ganda', () => {
  const hs = buildHoldings([
    inv({ id: 'p', current_price: 900000000 }),
    inv({ id: 'k', type: 'kendaraan', name: 'Mobil', current_price: 150000000 }),
    inv({ id: 'b', type: 'barang', name: 'Jam', current_price: 10000000 }),
    inv({ id: 'j', type: 'emas', subtype: 'perhiasan', name: 'Cincin', current_price: 0 }),
    inv({ id: 'e', type: 'emas', subtype: 'batangan', name: 'Antam', current_price: 700000 }),
  ], [
    beli('p', 900000000), beli('k', 150000000), beli('b', 10000000),
    beli('j', 5000000), beli('e', 700000, 2),
  ])
  assert.equal(totalOf(hs, 'aset-fisik'), 1065000000)
  assert.equal(totalOf(hs, 'emas'), 1400000)
  assert.equal(totalOf(hs), 1066400000)
})

check('migrasi melonggarkan jenis dan mengunci hak RPC', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261230120000_aset_fisik.sql', import.meta.url), 'utf8')
  for (const t of ASET_FISIK) assert.ok(sql.includes(`'${t}'`), `jenis ${t} ada di migrasi`)
  assert.ok(/revoke all on function public\.add_investment/.test(sql))
  assert.ok(/grant execute on function public\.add_investment.*to authenticated/.test(sql))
  assert.ok(/current_price = p_amount/.test(sql))
})

check('snapshot constraint memuat jenis aset fisik', () => {
  const list = JSON.parse(readFileSync(new URL('../supabase/snapshot/constraint.json', import.meta.url), 'utf8'))
  const def = list.find((c) => c.tabel === 'investments' && c.conname === 'investments_type_check')?.definisi ?? ''
  for (const t of [...ASET_FISIK, 'emas', 'saham', 'deposito', 'reksadana', 'crypto', 'lainnya']) {
    assert.ok(def.includes(`'${t}'`), `constraint memuat ${t}`)
  }
})

console.log(`\n${n} pemeriksaan lulus`)
