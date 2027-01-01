/* Semua fitur: katalog, favorit, dan rute ke Rencana (npm run test:fitur-menu). */
import assert from 'node:assert/strict'
import { ALL, DEFAULT_FAV, GROUPS, MAX_FAV, cleanFav, labelOf, toolRequest } from '../src/components/fitur/fiturData.js'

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

check('rute: layar kedua untuk lima fitur, lembar untuk sisanya', () => {
  assert.deepEqual(toolRequest('sehat'), { view: 'kesehatan' })
  assert.deepEqual(toolRequest('harga'), { view: 'harga-barang' })
  assert.deepEqual(toolRequest('target'), { view: 'target-tahun' })
  assert.deepEqual(toolRequest('perjalanan'), { view: 'perjalanan' })
  assert.deepEqual(toolRequest('label'), { view: 'label-acara' })
  for (const k of ['rekap', 'ingin', 'beli', 'proyeksi', 'zakat']) assert.deepEqual(toolRequest(k), { modal: k })
})

check('label Target memuat tahun', () => {
  assert.equal(labelOf('target', 'Target', 2027), 'Target 2027')
  assert.equal(labelOf('beli', 'Aman beli ini?', 2027), 'Aman beli ini?')
})

console.log(`\n${n} pemeriksaan lolos`)
