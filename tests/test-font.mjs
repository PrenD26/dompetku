import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DEFAULT_FONT, FONTS, fontOf, normalizeFont } from '../src/lib/view/font.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const css = read('../src/styles/index.css')

check('kunci unik, bawaan ada di daftar, dan hanya satu font tanpa unduhan ("sistem")', () => {
  const keys = FONTS.map((f) => f.key)
  assert.equal(new Set(keys).size, keys.length)
  assert.ok(keys.includes(DEFAULT_FONT))
  assert.deepEqual(FONTS.filter((f) => f.family === null).map((f) => f.key), ['sistem'])
  for (const f of FONTS) assert.ok(f.label && f.desc && f.stack, f.key)
})

check('normalizeFont: nilai asing/kosong/prototipe jatuh ke bawaan', () => {
  for (const bad of [null, undefined, '', 'comic', '__proto__', 'constructor', 42]) assert.equal(normalizeFont(bad), DEFAULT_FONT)
  for (const f of FONTS) assert.equal(normalizeFont(f.key), f.key)
  assert.equal(fontOf('nope').key, DEFAULT_FONT)
})

check('bawaan: stack sama dengan --font-sans di @theme index.css', () => {
  const m = css.match(/@theme \{ --font-sans: ([^;]+);/)
  assert.ok(m, '@theme --font-sans tidak ditemukan')
  assert.equal(m[1], fontOf(DEFAULT_FONT).stack)
})

check('tiap font non-bawaan punya aturan html[data-font] dengan stack yang sama', () => {
  for (const f of FONTS.filter((x) => x.key !== DEFAULT_FONT)) {
    const re = new RegExp(`html\\[data-font='${f.key}'\\]\\s*\\{\\s*--font-sans:\\s*([^;]+);`)
    const m = css.match(re)
    assert.ok(m, `aturan CSS untuk ${f.key} hilang`)
    assert.equal(m[1], f.stack, f.key)
  }
  /* Tidak ada aturan untuk kunci yang sudah tak ada di daftar. */
  const ruled = [...css.matchAll(/html\[data-font='([^']+)'\]/g)].map((m) => m[1])
  for (const k of ruled) assert.ok(FONTS.some((f) => f.key === k), `aturan yatim: ${k}`)
})

check('@import Google Fonts memuat semua family (bobot 400–800, display=swap) dan tidak ada yang lain', () => {
  const url = css.match(/@import url\('(https:\/\/fonts\.googleapis\.com\/css2\?[^']+)'\)/)?.[1]
  assert.ok(url, '@import Google Fonts tidak ditemukan')
  const fams = [...url.matchAll(/family=([^:&]+):wght@([\d;]+)/g)]
  assert.deepEqual(
    fams.map((m) => decodeURIComponent(m[1].replace(/\+/g, ' '))).sort(),
    FONTS.map((f) => f.family).filter(Boolean).sort(),
  )
  for (const m of fams) assert.equal(m[2], '400;500;600;700;800')
  assert.ok(url.endsWith('&display=swap'))
})

check('ikon "font" tersedia untuk baris Preferensi', () => {
  const icon = read('../src/components/ui/Icon.jsx')
  assert.match(icon, /\bfont: faFont,/)
  assert.match(icon, /\bfaFont,\n\} from/)
})

console.log(`\n${n} tes lulus`)
