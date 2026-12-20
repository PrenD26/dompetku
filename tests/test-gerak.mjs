/* Tingkat animasi pilihan pengguna (lib/view/gerak.js). Jalankan: `npm run test:gerak`
   Tiga level: Mati (tanpa animasi), Halus (durasi dipangkas, suara tetap, tanpa blur),
   Penuh (animasi penuh + suara + blur). */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  DEFAULT_GERAK, GERAK, GERAK_T, effectiveGerak, gerakBlur, gerakDesc, gerakLabel, gerakMs, gerakT,
  normalizeGerak, reduced,
} from '../src/lib/view/gerak.js'
import { scaleTransition } from '../src/lib/view/motion.js'
import { scaleTimes } from '../scripts/postcss-gerak-scale.mjs'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

eq(GERAK.map((g) => g.key), ['mati', 'halus', 'penuh'], 'tiga pilihan, dari paling ringan')
eq(GERAK.map((g) => g.label), ['Mati', 'Halus', 'Penuh'])
eq(DEFAULT_GERAK, 'penuh')
eq(normalizeGerak('halus'), 'halus')
eq(normalizeGerak('sedang'), 'halus', 'pilihan lama Sedang pindah ke Halus')
eq(normalizeGerak('off'), DEFAULT_GERAK, 'nilai tak dikenal jatuh ke bawaan')
eq(normalizeGerak(null), DEFAULT_GERAK)
eq(normalizeGerak(''), DEFAULT_GERAK)
eq(gerakLabel('halus'), 'Halus')
eq(gerakLabel('sedang'), 'Halus', 'label pilihan lama mengikuti Halus')
eq(gerakLabel('rusak'), 'Penuh', 'label nilai rusak = label bawaan')
assert.ok(gerakDesc('mati').includes('Tanpa animasi'), 'Mati: keterangan menyebut tanpa animasi'); n += 1
assert.ok(gerakDesc('halus').includes('tanpa blur'), 'Halus: tanpa blur'); n += 1
assert.ok(gerakDesc('penuh').includes('blur'), 'Penuh: efek blur'); n += 1
assert.ok(['mati', 'halus', 'penuh'].every((k) => !gerakDesc(k).includes('suara tetap')), 'keterangan tak lagi menyebut suara tetap'); n += 1
eq(gerakDesc('rusak'), gerakDesc('penuh'), 'keterangan nilai rusak = keterangan bawaan')

eq(effectiveGerak('penuh', false), 'penuh', 'tanpa minta gerak dikurangi: pilihan dipakai')
eq(effectiveGerak('halus', false), 'halus')
eq(effectiveGerak('penuh', true), 'halus', 'OS reduce menurunkan Penuh ke Halus')
eq(effectiveGerak('halus', true), 'halus')
eq(effectiveGerak('mati', true), 'mati', 'OS reduce tidak menaikkan Mati')

/* Skala durasi: Mati 0, Halus separuh, Penuh utuh. */
eq(GERAK_T, { mati: 0, halus: 0.5, penuh: 1 })
eq(gerakT('penuh'), 1); eq(gerakT('halus'), 0.5); eq(gerakT('mati'), 0)
eq(gerakMs(400, 'penuh'), 400); eq(gerakMs(400, 'halus'), 200); eq(gerakMs(400, 'mati'), 0)
eq(gerakMs(240, 'sedang'), 120, 'pilihan lama mengikuti Halus')

/* Blur hanya di Penuh. */
eq(gerakBlur('penuh'), true); eq(gerakBlur('halus'), false); eq(gerakBlur('mati'), false)

/* `reduced()`/`gerakT()` membaca pilihan tersimpan; di Node cukup tiruan. */
const store = { value: 'penuh', getItem() { return this.value }, setItem() {} }
globalThis.localStorage = store
eq(reduced(), false, 'Penuh: bergerak'); eq(gerakT(), 1)
store.value = 'halus'
eq(reduced(), false, 'Halus tetap bergerak, hanya lebih singkat'); eq(gerakT(), 0.5)
store.value = 'sedang'
eq(reduced(), false, 'pilihan lama Sedang = Halus'); eq(gerakT(), 0.5)
store.value = 'mati'
eq(reduced(), true, 'Mati: diam'); eq(gerakT(), 0)
delete globalThis.localStorage

/* Transisi Motion: tween dikali t, spring dipercepat dengan rasio redaman tetap. */
const tween = { duration: 0.24, ease: [0.4, 0, 0.2, 1] }
eq(scaleTransition(tween, 1), tween, 'Penuh: tak diubah')
eq(scaleTransition(tween, 0.5).duration, 0.12); eq(scaleTransition(tween, 0.5).ease, tween.ease)
eq(scaleTransition(tween, 0), { duration: 0 }, 'Mati: seketika')
const sp = { type: 'spring', stiffness: 220, damping: 30, mass: 1, restDelta: 0.5 }
const sp2 = scaleTransition(sp, 0.5)
eq([sp2.stiffness, sp2.damping, sp2.mass, sp2.restDelta], [880, 60, 1, 0.5])
const zeta = (s) => s.damping / (2 * Math.sqrt(s.stiffness * s.mass))
assert.ok(Math.abs(zeta(sp) - zeta(sp2)) < 1e-9, 'rasio redaman (pantulan) tetap sama'); n += 1

/* Plugin build: durasi dan jeda dibungkus `--gerak-t`. */
const W = (t) => `calc(${t} * var(--gerak-t, 1))`
eq(scaleTimes('animation', 'fade-in .24s ease-out'), `fade-in ${W('.24s')} ease-out`)
eq(scaleTimes('animation', 'rise-block .38s cubic-bezier(.22, 1, .36, 1) 45ms backwards'),
  `rise-block ${W('.38s')} cubic-bezier(.22, 1, .36, 1) ${W('45ms')} backwards`, 'durasi lalu jeda; kurva dibiarkan')
eq(scaleTimes('transition', 'opacity .15s linear, transform .2s ease .1s'),
  `opacity ${W('.15s')} linear, transform ${W('.2s')} ease ${W('.1s')}`, 'daftar dipisah per koma')
eq(scaleTimes('animation', 'lg-float 5s ease-in-out infinite'), null, 'animasi berulang tak dipercepat')
eq(scaleTimes('transition', 'none'), null)
eq(scaleTimes('transition', 'opacity 0s linear'), null, '0s dibiarkan')
eq(scaleTimes('animation-duration', '.26s'), W('.26s'))
eq(scaleTimes('animation-delay', '.28s, 0s'), `${W('.28s')}, 0s`)
eq(scaleTimes('transition-duration', '300ms'), W('300ms'), 'kelas duration-300 Tailwind')
eq(scaleTimes('--default-transition-duration', '.15s'), W('.15s'), 'transition-* Tailwind')
eq(scaleTimes('--tw-duration', '300ms'), W('300ms'))
eq(scaleTimes('animation', `x ${W('.2s')}`), null, 'tidak dibungkus dua kali')
eq(scaleTimes('color', '.2s'), null, 'properti lain dibiarkan')

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const readCss = () => {
  const load = (name) => read('src/styles/' + name).replace(/@import\s+'\.\/([^']+)';/g, (_, f) => load(f))
  return load('index.css')
}
const css = readCss()
assert.ok(css.includes('[data-gerak="mati"]'), 'CSS belum punya aturan mati'); n += 1
assert.ok(!css.includes('[data-gerak="sedang"]'), 'sisa aturan Sedang di CSS'); n += 1
assert.ok(!css.includes('[data-gerak="halus"]'), 'Halus tidak punya aturan CSS sendiri: ia hanya memangkas durasi'); n += 1
const depth = read('src/styles/depth.css')
assert.ok(/html:not\(\[data-gerak="penuh"\]\)[^{]*\.scrim-sheet[^{]*\{[^}]*backdrop-filter: none/.test(depth), 'blur harus mati di luar Penuh'); n += 1
assert.ok(depth.includes('--dim-sheet-flat') && depth.includes('--dim-dialog-flat'), 'layar semi gelap tanpa blur belum ada'); n += 1
const vite = read('vite.config.js')
assert.ok(vite.includes('gerakScale()'), 'plugin skala durasi belum dipasang di build'); n += 1
const settings = read('src/components/settings/Settings.jsx')
assert.ok(settings.includes('setGerak'), 'pengatur animasi belum terpasang di Preferensi'); n += 1
assert.ok(settings.includes('<ChoiceSheet') && settings.includes('options={GERAK}'), 'tingkat animasi belum berupa daftar pilihan'); n += 1
assert.ok(settings.includes('location.reload'), 'Terapkan belum memuat ulang aplikasi'); n += 1
const policy = read('src/components/layout/MotionPolicy.jsx')
assert.ok(policy.includes('useGerak') && policy.includes("'always'") && !policy.includes("'halus'"), 'MotionConfig: hanya Mati yang mematikan gerak'); n += 1
const boot = read('src/components/layout/BootScreen.jsx')
assert.ok(!/if \(calm\) return\s*\n\s*playSfx/.test(boot), 'suara pembuka tidak boleh dilewati di Mati'); n += 1
const sfx = read('src/lib/view/sfx.js')
assert.ok(!sfx.includes('gerak'), 'suara tidak boleh bergantung pada pilihan animasi'); n += 1

console.log(`OK — ${n} pemeriksaan`)
