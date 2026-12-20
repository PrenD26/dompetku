import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DEFAULT_FONT, FONTS, fontOf, normalizeFont } from '../src/lib/view/font.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const css = read('../src/styles/index.css')
const tema = read('../src/styles/tema.css')

check('kunci unik, bawaan ada di daftar, dan hanya satu font tanpa unduhan ("sistem")', () => {
  const keys = FONTS.map((f) => f.key)
  assert.equal(new Set(keys).size, keys.length)
  assert.ok(keys.includes(DEFAULT_FONT))
  assert.deepEqual(FONTS.filter((f) => f.family === null).map((f) => f.key), ['sistem'])
  for (const f of FONTS) assert.ok(f.label && f.stack, f.key)
})

check('normalizeFont: nilai asing/kosong/prototipe jatuh ke bawaan', () => {
  for (const bad of [null, undefined, '', 'comic', '__proto__', 'constructor', 42]) assert.equal(normalizeFont(bad), DEFAULT_FONT)
  for (const f of FONTS) assert.equal(normalizeFont(f.key), f.key)
  assert.equal(fontOf('nope').key, DEFAULT_FONT)
})

check('bawaan: stack sama dengan --font-sans di @theme tema.css', () => {
  const m = tema.match(/@theme \{ --font-sans: ([^;]+);/)
  assert.ok(m, '@theme --font-sans tidak ditemukan')
  assert.equal(m[1], fontOf(DEFAULT_FONT).stack)
})

check('tiap font non-bawaan punya aturan html[data-font] dengan stack yang sama', () => {
  for (const f of FONTS.filter((x) => x.key !== DEFAULT_FONT)) {
    const re = new RegExp(`html\\[data-font='${f.key}'\\]\\s*\\{\\s*--font-sans:\\s*([^;]+);`)
    const m = tema.match(re)
    assert.ok(m, `aturan CSS untuk ${f.key} hilang`)
    assert.equal(m[1], f.stack, f.key)
  }
  /* Tidak ada aturan untuk kunci yang sudah tak ada di daftar. */
  const ruled = [...tema.matchAll(/html\[data-font='([^']+)'\]/g)].map((m) => m[1])
  for (const k of ruled) assert.ok(FONTS.some((f) => f.key === k), `aturan yatim: ${k}`)
})

check('@import Google Fonts memuat semua family dengan bobot yang tersedia', () => {
  const url = css.match(/@import url\('(https:\/\/fonts\.googleapis\.com\/css2\?[^']+)'\)/)?.[1]
  assert.ok(url, '@import Google Fonts tidak ditemukan')
  const fams = [...url.matchAll(/family=([^:&]+):wght@([\d;.]+)/g)]
  assert.deepEqual(
    fams.map((m) => decodeURIComponent(m[1].replace(/\+/g, ' '))).sort(),
    FONTS.map((f) => f.family).filter(Boolean).sort(),
  )
  /* Font statis ditulis sebagai daftar bobot: Poppins punya lima, Pacifico
     hanya satu. Sisanya rentang variabel; normal (400) harus tersedia dan
     ketebalan harus bisa naik sampai 700. */
  const STATIC = { Poppins: '400;500;600;700;800', Pacifico: '400' }
  for (const m of fams) {
    const name = decodeURIComponent(m[1].replace(/\+/g, ' '))
    if (STATIC[name]) { assert.equal(m[2], STATIC[name], name); continue }
    const [lo, hi] = m[2].split('..').map(Number)
    assert.ok(Number.isFinite(lo) && Number.isFinite(hi), `${name}: ${m[2]}`)
    assert.ok(lo <= 400, `${name}: rentang ${m[2]} harus memuat 400`)
    assert.ok(hi >= 700, `${name}: rentang ${m[2]} harus mencapai 700`)
  }
  assert.ok(url.endsWith('&display=swap'))
})

check('font skrip ditandai dan memakai cadangan cursive', () => {
  const scripts = FONTS.filter((f) => f.script)
  assert.ok(scripts.length >= 3, 'perlu beberapa pilihan font skrip')
  for (const f of scripts) {
    assert.equal(f.family, f.label, f.key)
    assert.ok(f.stack.endsWith(', cursive'), f.key)
  }
  for (const f of FONTS.filter((x) => !x.script)) assert.ok(f.stack.endsWith(', sans-serif'), f.key)
})

check('ikon "font" tersedia untuk baris Preferensi', () => {
  const icon = read('../src/components/ui/Icon.jsx')
  /* Ikon kini dari Material Symbols (bukan Font Awesome): kunci `font` harus
     memetakan ke satu SVG yang diimpor di berkas yang sama. */
  const m = icon.match(/\bfont: G\((m_\w+)\),/)
  assert.ok(m, 'kunci font tidak ada di ICONS')
  assert.match(icon, new RegExp(`import ${m[1]} from '@material-symbols/`))
})

check('pemilih font = dropdown yang dilipat, bukan deretan geser; tiap pilihan memakai fontnya sendiri', () => {
  const panel = read('../src/components/settings/FontPanel.jsx')
  assert.ok(panel.includes('aria-haspopup="listbox"') && panel.includes('role="listbox"') && panel.includes('role="option"'))
  assert.ok(panel.includes('<Collapse open={open}'), 'daftar dilipat di dalam kartu (Section memotong pop-up)')
  assert.ok(panel.includes('style={{ fontFamily: f.stack }}'), 'pilihan ditulis dengan fontnya sendiri')
  assert.ok(panel.includes('onPickFont(f.key); setOpen(false)'), 'memilih memasang font lalu menutup daftar')
  assert.ok(!panel.includes('overflow-x-auto'), 'deretan geser ke samping sudah dilepas')
})

console.log(`\n${n} tes lulus`)
