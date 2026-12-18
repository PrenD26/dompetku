import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ICON_EMOJI, emojiOf } from '../src/lib/finance/kategoriEmoji.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const iconSrc = readFileSync(new URL('../src/components/ui/Icon.jsx', import.meta.url), 'utf8')

/* Kunci `CATEGORY_ICONS` dibaca dari sumbernya (Icon.jsx memuat file .svg, tidak bisa diimpor di Node). */
const block = iconSrc.slice(iconSrc.indexOf('export const CATEGORY_ICONS'))
const keys = [...new Set([...block.slice(0, block.indexOf('\n]')).matchAll(/key: '([^']+)'/g)].map((m) => m[1]))]

check('daftar ikon kategori terbaca', () => {
  assert.ok(keys.length >= 80, `hanya ${keys.length} kunci`)
})

check('tiap ikon kategori punya emoji', () => {
  const tanpa = keys.filter((k) => !ICON_EMOJI[k])
  assert.deepEqual(tanpa, [])
})

check('tidak ada emoji kosong atau kunci yatim', () => {
  for (const [k, v] of Object.entries(ICON_EMOJI)) {
    assert.ok(typeof v === 'string' && v.length > 0, `emoji kosong: ${k}`)
    assert.ok(keys.includes(k), `kunci tak dikenal di CATEGORY_ICONS: ${k}`)
  }
})

check('emojiOf: kunci tak dikenal atau kosong jadi null (jatuh ke ikon biasa)', () => {
  assert.equal(emojiOf('utensils'), ICON_EMOJI.utensils)
  assert.equal(emojiOf('arrow-up'), null)
  assert.equal(emojiOf('flow-in'), null)
  assert.equal(emojiOf('flow-out'), null)
  assert.equal(emojiOf(null), null)
  assert.equal(emojiOf(undefined), null)
  assert.equal(emojiOf(''), null)
})

console.log(`${n} tes lolos`)
