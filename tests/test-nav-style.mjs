/* Gaya navigasi tanpa browser: `node tests/test-nav-style.mjs` */
import assert from 'node:assert/strict'
import { NAV_STYLES, DEFAULT_NAV_STYLE, normalizeNavStyle, getNavStyle, setNavStyle, subscribeNavStyle, NAV_STYLE_KEY } from '../src/lib/view/navStyle.js'
import { NAV_ITEMS, NAV_ITEMS_MOBILE } from '../src/components/layout/items.js'
import { openLayers } from '../src/lib/view/history.js'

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

check('daftar pilihan', () => {
  assert.deepEqual(NAV_STYLES.map((s) => s.key), ['dock', 'classic'])
})

check('menu dock: empat tujuan, tanpa Investasi dan Pengaturan', () => {
  assert.deepEqual(NAV_ITEMS_MOBILE.map(([k]) => k), ['ringkasan', 'riwayat', 'rencana', 'kekayaan'])
  assert.equal(new Set(NAV_ITEMS_MOBILE.map(([, , icon]) => icon)).size, 4)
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

console.log(`\n${n} pemeriksaan lulus`)
