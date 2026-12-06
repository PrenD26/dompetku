/* Ukuran huruf nominal besar. Jalankan: `node tests/test-fit.mjs` */
import assert from 'node:assert/strict'
import { fitFontSize, FIT_EM } from '../src/lib/util/fit.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

/* Lebar kartu (px) → ukuran yang dipilih browser untuk `clamp(min, 100cqw / k, max)`. */
const resolve = (css, cqw) => {
  const m = /^clamp\((\d+)px, calc\(100cqw \/ ([\d.]+)\), (.+)\)$/.exec(css)
  assert.ok(m, css)
  const [min, k, max] = [Number(m[1]), Number(m[2]), m[3]]
  const top = max.endsWith('px') ? Number(max.slice(0, -2)) : Infinity
  return Math.min(top, Math.max(min, cqw / k))
}

check('nominal pendek tetap di ukuran maksimum', () => {
  assert.equal(resolve(fitFontSize('Rp\u00A01.000'), 300), 38)
})

check('nominal panjang mengecil sampai muat di lebar kartu', () => {
  const text = 'Rp\u00A0123.456.789.012.345'
  const size = resolve(fitFontSize(text), 246)
  assert.ok(size < 38 && size >= 18)
  /* lebar perkiraan = karakter x em x ukuran, harus <= lebar kartu */
  assert.ok(Array.from(text).length * FIT_EM * size <= 246 + 0.01)
})

check('makin panjang makin kecil, tidak pernah di bawah batas bawah', () => {
  const a = resolve(fitFontSize('Rp\u00A01.234.567.890'), 240)
  const b = resolve(fitFontSize('Rp\u00A01.234.567.890.123.456.789'), 240)
  assert.ok(b < a)
  assert.equal(resolve(fitFontSize('9'.repeat(80)), 240), 18)
})

check('batas atas bisa berupa variabel CSS; bukan teks → batas atas apa adanya', () => {
  assert.match(fitFontSize('Rp\u00A01', { max: 'var(--wmax)' }), /, var\(--wmax\)\)$/)
  assert.equal(fitFontSize(null, { max: '32px' }), '32px')
  assert.equal(fitFontSize('', { max: '32px' }), 'clamp(18px, calc(100cqw / 0.60), 32px)')
})

console.log(`\n${n} pemeriksaan lulus`)
