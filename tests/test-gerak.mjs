/* Tingkat animasi pilihan pengguna (lib/view/gerak.js). Jalankan: `npm run test:gerak` */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DEFAULT_GERAK, GERAK, effectiveGerak, gerakDesc, gerakLabel, gerakPenuh, normalizeGerak, reduced } from '../src/lib/view/gerak.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

eq(GERAK.map((g) => g.key), ['mati', 'halus', 'sedang', 'penuh'], 'urutan pilihan dari paling ringan')
eq(GERAK.map((g) => g.label), ['Mati', 'Halus', 'Sedang', 'Penuh'])
eq(normalizeGerak('halus'), 'halus')
eq(normalizeGerak('off'), DEFAULT_GERAK, 'nilai tak dikenal jatuh ke bawaan')
eq(normalizeGerak(null), DEFAULT_GERAK)
eq(normalizeGerak(''), DEFAULT_GERAK)
eq(gerakLabel('sedang'), 'Sedang')
eq(gerakLabel('rusak'), 'Penuh', 'label nilai rusak = label bawaan')
eq(gerakDesc('mati'), 'Tanpa animasi. Paling ringan untuk HP lama.')
eq(gerakDesc('rusak'), gerakDesc('penuh'), 'keterangan nilai rusak = keterangan bawaan')

eq(effectiveGerak('penuh', false), 'penuh', 'tanpa minta gerak dikurangi: pilihan dipakai')
eq(effectiveGerak('sedang', false), 'sedang')
eq(effectiveGerak('penuh', true), 'halus', 'OS reduce menurunkan Penuh ke Halus')
eq(effectiveGerak('sedang', true), 'halus')
eq(effectiveGerak('halus', true), 'halus')
eq(effectiveGerak('mati', true), 'mati', 'OS reduce tidak menaikkan Mati')

/* `reduced()`/`gerakPenuh()` membaca pilihan tersimpan; di Node cukup tiruan. */
const store = { value: 'penuh', getItem() { return this.value }, setItem() {} }
globalThis.localStorage = store
eq(reduced(), false, 'Penuh: angka dan grafik boleh bergerak')
eq(gerakPenuh(), true)
store.value = 'sedang'
eq(reduced(), false, 'Sedang: animasi interaksi tetap')
eq(gerakPenuh(), false, 'Sedang: hiasan sekali jalan diam')
store.value = 'halus'
eq(reduced(), true, 'Halus: hanya pudar')
eq(gerakPenuh(), false)
store.value = 'mati'
eq(reduced(), true)
delete globalThis.localStorage

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const css = read('src/styles/index.css')
for (const lv of ['mati', 'halus', 'sedang']) {
  assert.ok(css.includes(`[data-gerak="${lv}"]`), `CSS belum punya aturan ${lv}`); n += 1
}
const settings = read('src/components/settings/Settings.jsx')
assert.ok(settings.includes('setGerak'), 'pengatur animasi belum terpasang di Preferensi'); n += 1
assert.ok(settings.includes('<ChoiceSheet') && settings.includes('options={GERAK}'), 'tingkat animasi belum berupa daftar pilihan'); n += 1
assert.ok(settings.includes('location.reload'), 'Terapkan belum memuat ulang aplikasi'); n += 1
const policy = read('src/components/layout/MotionPolicy.jsx')
assert.ok(policy.includes('useGerak') && policy.includes("'always'"), 'MotionConfig belum mengikuti pilihan'); n += 1

console.log(`OK — ${n} pemeriksaan`)
