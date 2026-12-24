import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { SENI, WARNA, EMOJI_SENI, hasSeni } from '../src/lib/finance/kategoriSeni.js'
import { GOAL_EMOJIS, GOAL_ICONS, goalArt } from '../src/lib/finance/goalLook.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const read = (p) => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8')
const iconSrc = read('components/ui/Icon.jsx')
const nav = read('components/ui/navIcons.jsx')

const block = iconSrc.slice(iconSrc.indexOf('export const CATEGORY_ICONS'))
const keys = [...new Set([...block.slice(0, block.indexOf('\n]')).matchAll(/key: '([^']+)'/g)].map((m) => m[1]))]

check('tiap ikon kategori punya gambar berwarna', () => {
  assert.ok(keys.length >= 80, `hanya ${keys.length} kunci`)
  assert.deepEqual(keys.filter((k) => !hasSeni(k)), [])
})

check('format gambar sah: jenis bentuk, warna, dan jumlah angka', () => {
  const butuh = { c: 5, o: 6, r: 7 }
  for (const [k, v] of Object.entries(SENI)) {
    for (const bentuk of v.split(';')) {
      const bagian = bentuk.split(' ')
      assert.ok(['p', 's', 'c', 'o', 'r'].includes(bagian[0]), `${k}: ${bentuk}`)
      assert.ok(WARNA[bagian[1]], `${k}: warna ${bagian[1]}`)
      if (butuh[bagian[0]]) assert.equal(bagian.length, butuh[bagian[0]], `${k}: ${bentuk}`)
    }
  }
})

check('semua nilai ikon Tujuan (emoji lama dan kunci lama) punya gambar', () => {
  for (const e of GOAL_EMOJIS) assert.ok(hasSeni(goalArt(e)), e)
  for (const { key } of GOAL_ICONS) assert.ok(hasSeni(goalArt(key)), key)
  assert.equal(Object.keys(EMOJI_SENI).length, GOAL_EMOJIS.length)
  assert.equal(goalArt('tidak-ada'), null)
})

check('tiap nama ikon yang ditulis langsung di kode punya gambar', () => {
  const sah = new Set([...Object.keys(SENI), 'pencil', 'calendar', 'more', 'invest',
    ...[...nav.matchAll(/^  '?([\w-]+)'?:/gm)].map((m) => m[1]), 'av-headphones', 'av-bolt'])
  const files = readdirSync(new URL('../src/', import.meta.url), { recursive: true }).filter((f) => /\.jsx?$/.test(f))
  for (const f of files) {
    for (const m of read(f.replace(/\\/g, '/')).matchAll(/(?:<Icon name=|\bicon[=:] ?)["']([\w-]+)["']/g)) {
      assert.ok(sah.has(m[1]), `${f}: ikon "${m[1]}" tidak punya gambar`)
    }
  }
})

console.log(`${n} tes lolos`)
