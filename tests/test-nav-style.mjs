/* Gaya navigasi tanpa browser: `node tests/test-nav-style.mjs` */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { NAV_STYLES, DEFAULT_NAV_STYLE, normalizeNavStyle, getNavStyle, setNavStyle, subscribeNavStyle, NAV_STYLE_KEY, DOCK_GLASS_KEY, DEFAULT_DOCK_GLASS, getDockGlass, setDockGlass } from '../src/lib/view/navStyle.js'
import { NAV_ITEMS, NAV_ITEMS_MOBILE } from '../src/components/layout/items.js'
import { LAYER_KEYS, openLayers } from '../src/lib/view/history.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

check('nilai tak dikenal jatuh ke bawaan (dock)', () => {
  assert.equal(DEFAULT_NAV_STYLE, 'dock')
  for (const v of [undefined, null, '', 'x', 'Dock', 1]) assert.equal(normalizeNavStyle(v), 'dock')
  assert.equal(normalizeNavStyle('classic'), 'classic')
  assert.equal(normalizeNavStyle('dock'), 'dock')
})

check('tanpa localStorage tetap aman', () => {
  assert.equal(getNavStyle(), 'dock')
  setNavStyle('classic') // tidak boleh melempar
})

const store = new Map()
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) }

check('simpan dan baca', () => {
  setNavStyle('classic')
  assert.equal(store.get(NAV_STYLE_KEY), 'classic')
  assert.equal(getNavStyle(), 'classic')
  setNavStyle('dock')
  assert.equal(getNavStyle(), 'dock')
  setNavStyle('ngawur')
  assert.equal(store.get(NAV_STYLE_KEY), 'dock')
})

check('pelanggan diberi tahu sekali per perubahan dan bisa berhenti', () => {
  let calls = 0
  const off = subscribeNavStyle(() => { calls += 1 })
  setNavStyle('classic')
  assert.equal(calls, 1)
  off()
  setNavStyle('dock')
  assert.equal(calls, 1)
})

check('dock kaca bawaannya mati, nilai rusak juga mati', () => {
  assert.equal(DEFAULT_DOCK_GLASS, false)
  assert.equal(getDockGlass(), false)
  store.delete(DOCK_GLASS_KEY)
  assert.equal(getDockGlass(), false)
  store.set(DOCK_GLASS_KEY, 'x')
  assert.equal(getDockGlass(), false)
  store.set(DOCK_GLASS_KEY, '0')
  assert.equal(getDockGlass(), false)
})

check('dock kaca disimpan sebagai 1 dan 0', () => {
  setDockGlass(true)
  assert.equal(store.get(DOCK_GLASS_KEY), '1')
  assert.equal(getDockGlass(), true)
  setDockGlass(false)
  assert.equal(store.get(DOCK_GLASS_KEY), '0')
  assert.equal(getDockGlass(), false)
})

check('dock kaca memberi tahu pelanggan sekali dan bisa berhenti', () => {
  let calls = 0
  const off = subscribeNavStyle(() => { calls += 1 })
  setDockGlass(true)
  assert.equal(calls, 1)
  off()
  setDockGlass(false)
  assert.equal(calls, 1)
})

check('gaya navigasi dan dock kaca tidak saling mengubah', () => {
  setNavStyle('dock')
  setDockGlass(true)
  setNavStyle('classic')
  assert.equal(getDockGlass(), true)
  setNavStyle('dock')
  setDockGlass(false)
  assert.equal(getNavStyle(), 'dock')
})

check('daftar pilihan', () => {
  assert.deepEqual(NAV_STYLES.map((s) => s.key), ['dock', 'classic'])
})

check('menu HP: lima tujuan, Investasi punya tombol sendiri, tanpa Pengaturan', () => {
  assert.deepEqual(NAV_ITEMS_MOBILE.map(([k]) => k), ['ringkasan', 'riwayat', 'rencana', 'kekayaan', 'investasi'])
  assert.equal(new Set(NAV_ITEMS_MOBILE.map(([, , icon]) => icon)).size, 5)
})

check('ikon Rencana punya varian garis dan berisi yang berbeda', () => {
  const dir = new URL('../node_modules/@material-symbols/svg-500/rounded/', import.meta.url)
  for (const n of ['pie_chart', 'account_balance_wallet', 'candlestick_chart', 'home', 'receipt_long']) {
    assert.notEqual(readFileSync(new URL(`${n}.svg`, dir), 'utf8'), readFileSync(new URL(`${n}-fill.svg`, dir), 'utf8'), n)
  }
  assert.ok(NAV_ITEMS_MOBILE.some(([k, , icon]) => k === 'rencana' && icon === 'plan'))
})

check('menu klasik tidak berubah', () => {
  assert.deepEqual(NAV_ITEMS.map(([k]) => k), ['ringkasan', 'riwayat', 'investasi'])
})

check('lapisan riwayat di dalam halaman dihitung per kunci', () => {
  globalThis.history = { state: null }
  assert.equal(openLayers(), 0)
  globalThis.history = { state: { foo: 1 } }
  assert.equal(openLayers(), 0)
  globalThis.history = { state: { view: true } }
  assert.equal(openLayers(), 1)
  globalThis.history = { state: { view: true, sheet: true } }
  assert.equal(openLayers(), 2)
  globalThis.history = { state: { grup: true, view: true, sheet: true } }
  assert.equal(openLayers(), 3)
  globalThis.history = { state: { panel: 'menu', view: true } } // panel terbuka: bukan urusan pindah menu
  assert.equal(openLayers(), 0)
})

check('semua kunci eksplisit useViewLayer tercakup di LAYER_KEYS', () => {
  const files = readdirSync(new URL('../src/', import.meta.url), { recursive: true })
    .filter((f) => /\.(js|jsx)$/.test(f))
  const keys = new Set()
  const marker = 'useViewLayer('
  for (const f of files) {
    const src = readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')
    let i = 0
    while ((i = src.indexOf(marker, i)) !== -1) {
      let j = i + marker.length
      let depth = 1
      let quote = null
      let argStart = j
      const args = []
      for (; j < src.length && depth > 0; j++) {
        const c = src[j]
        if (quote) { if (c === '\\') j += 1; else if (c === quote) quote = null; continue }
        if (c === "'" || c === '"' || c === '`') { quote = c; continue }
        if (c === '(' || c === '[' || c === '{') depth += 1
        else if (c === ')' || c === ']' || c === '}') {
          depth -= 1
          if (depth === 0) { args.push(src.slice(argStart, j)); break }
        } else if (c === ',' && depth === 1) { args.push(src.slice(argStart, j)); argStart = j + 1 }
      }
      const key = args.length >= 3 ? args[2].trim().match(/^['"]([a-z]+)['"]$/)?.[1] : null
      if (key) keys.add(key)
      i = j + 1
    }
  }
  assert.ok(keys.size >= 15, 'pemindaian kunci tidak menemukan panggilan useViewLayer')
  assert.deepEqual([...keys].filter((k) => !LAYER_KEYS.includes(k)), [], 'kunci lapisan belum dibersihkan clearLayers')
})

console.log(`\n${n} pemeriksaan lulus`)
