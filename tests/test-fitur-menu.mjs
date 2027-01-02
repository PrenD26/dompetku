/* Semua fitur: katalog, favorit, dan lembar alat (npm run test:fitur-menu). */
import assert from 'node:assert/strict'
import { ALL, DEFAULT_FAV, GROUPS, MAX_FAV, alatDari, cleanFav, labelOf } from '../src/components/fitur/fiturData.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok  ' + name) }

check('katalog: 12 fitur, kunci unik, tiga kelompok', () => {
  assert.equal(ALL.length, 12)
  assert.equal(new Set(ALL.map(([k]) => k)).size, 12)
  assert.deepEqual(GROUPS.map(([t]) => t), ['Pantau', 'Rencanakan', 'Kelola'])
})

check('Tagihan berulang dan Arus ke depan bukan alat lagi (ada di Rencana → Rutin)', () => {
  const keys = ALL.map(([k]) => k)
  assert.ok(!keys.includes('berulang') && !keys.includes('arus'))
})

check('favorit bawaan: empat fitur yang ada di katalog', () => {
  assert.equal(DEFAULT_FAV.length, MAX_FAV)
  for (const k of DEFAULT_FAV) assert.ok(ALL.some(([key]) => key === k), k)
})

check('favorit lama: kunci yang pindah dibuang, semua hilang kembali ke bawaan, kosong sengaja dihormati', () => {
  assert.deepEqual(cleanFav(['arus', 'berulang', 'sehat', 'cocok']), ['sehat', 'cocok'])
  assert.deepEqual(cleanFav(['arus', 'berulang']), DEFAULT_FAV)
  assert.deepEqual(cleanFav([]), [])
  assert.deepEqual(cleanFav(null), DEFAULT_FAV)
  assert.equal(cleanFav(['sehat', 'beli', 'proyeksi', 'cocok', 'zakat']).length, MAX_FAV)
})

check('lembar: permintaan alat tidak pindah ke Rencana, sisanya tetap', () => {
  assert.equal(alatDari({ view: 'kesehatan' }), 'sehat')
  assert.equal(alatDari({ view: 'harga-barang' }), 'harga')
  assert.equal(alatDari({ view: 'target-tahun' }), 'target')
  assert.equal(alatDari({ view: 'perjalanan' }), 'perjalanan')
  assert.equal(alatDari({ view: 'label-acara' }), 'label')
  for (const k of ['rekap', 'ingin', 'beli', 'proyeksi', 'zakat']) assert.equal(alatDari({ modal: k }), k)
  for (const req of [{ sub: 'anggaran' }, { view: 'arus-kas' }, { view: 'tujuan' }, { modal: 'recur' }, { modal: 'saran' }]) {
    assert.equal(alatDari(req), null)
  }
})

check('label Target memuat tahun', () => {
  assert.equal(labelOf('target', 'Target', 2027), 'Target 2027')
  assert.equal(labelOf('beli', 'Aman beli ini?', 2027), 'Aman beli ini?')
})

console.log(`\n${n} pemeriksaan lolos`)
