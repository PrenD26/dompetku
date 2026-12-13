import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  GROUP_ALL, GROUP_OTHER, ICON_CHIPS, ICON_GROUPS, NAME_RULES, POPULAR_ICONS, pickIcons, suggestIcons, withBuiltinIcons,
} from '../src/lib/finance/kategoriIkon.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

/* CATEGORY_ICONS dibaca sebagai teks dari Icon.jsx (berkas JSX tidak bisa
   diimpor Node), jadi tes ini juga menangkap kunci yang salah ketik. */
const src = readFileSync(new URL('../src/components/ui/Icon.jsx', import.meta.url), 'utf8')
const block = src.slice(src.indexOf('export const CATEGORY_ICONS'), src.indexOf('export default function Icon'))
const ITEMS = [...block.matchAll(/key: '([^']+)', label: '([^']+)'/g)].map((m) => ({ key: m[1], label: m[2] }))
const KEYS = new Set(ITEMS.map((i) => i.key))
const keysOf = (list) => list.map((i) => i.key)

check('CATEGORY_ICONS terbaca dari Icon.jsx', () => assert.ok(ITEMS.length > 60))

check('semua kunci di POPULAR_ICONS & ICON_GROUPS ada di CATEGORY_ICONS', () => {
  for (const k of POPULAR_ICONS) assert.ok(KEYS.has(k), `POPULAR_ICONS: ${k}`)
  for (const g of ICON_GROUPS) for (const k of g.keys) assert.ok(KEYS.has(k), `${g.key}: ${k}`)
})

check('semua ikon saran di NAME_RULES ada di CATEGORY_ICONS dan tiap aturan punya 5 ikon unik', () => {
  for (const [words, icons] of NAME_RULES) {
    assert.ok(words.length > 0)
    assert.equal(new Set(icons).size, icons.length, `duplikat di ${words[0]}`)
    assert.ok(icons.length >= 5, `kurang dari 5 ikon: ${words[0]}`)
    for (const k of icons) assert.ok(KEYS.has(k), `${words[0]}: ${k}`)
  }
})

check('tiap chip (selain pencarian) menampilkan ikon, dan gabungannya = semua ikon', () => {
  const seen = new Set()
  for (const c of ICON_CHIPS) {
    const list = pickIcons(ITEMS, { group: c.key })
    assert.ok(list.length > 0, `chip kosong: ${c.key}`)
    list.forEach((i) => seen.add(i.key))
  }
  assert.deepEqual([...seen].sort(), [...KEYS].sort())
})

check('"Semua": ikon populer di depan sesuai urutan, tanpa kunci ganda', () => {
  const all = keysOf(pickIcons(ITEMS, { group: GROUP_ALL }))
  assert.deepEqual(all.slice(0, POPULAR_ICONS.length), POPULAR_ICONS)
  assert.equal(new Set(all).size, all.length)
  assert.equal(all.length, KEYS.size)
})

check('"Lainnya" hanya berisi ikon yang tidak masuk grup mana pun', () => {
  const grouped = new Set(ICON_GROUPS.flatMap((g) => g.keys))
  const other = keysOf(pickIcons(ITEMS, { group: GROUP_OTHER }))
  assert.ok(other.length > 0)
  assert.ok(other.every((k) => !grouped.has(k)))
})

check('pencarian meliputi semua grup dan mengabaikan chip aktif', () => {
  const r = keysOf(pickIcons(ITEMS, { group: 'makan', query: 'mobil' }))
  assert.ok(r.includes('car-side'))
  assert.ok(!r.includes('utensils'))
})

check('pencarian: huruf besar, spasi ekstra, banyak kata, dan nama grup', () => {
  assert.ok(keysOf(pickIcons(ITEMS, { query: '  GAME ' })).includes('gamepad'))
  assert.ok(keysOf(pickIcons(ITEMS, { query: 'rumah sakit' })).includes('hospital'))
  assert.ok(keysOf(pickIcons(ITEMS, { query: 'kesehatan' })).includes('pills'))
  assert.deepEqual(pickIcons(ITEMS, { query: 'zzzzqx' }), [])
})

check('suggestIcons("Hobi") = palet, kamera, gamepad, musik, buku', () => {
  const r = suggestIcons('Hobi')
  assert.equal(r.matched, true)
  assert.deepEqual(r.keys, ['palette', 'camera', 'gamepad', 'music', 'book'])
})

check('suggestIcons: kosong/tak dikenal → tidak matched, pakai saran bawaan per jenis', () => {
  const a = suggestIcons('')
  assert.equal(a.matched, false)
  assert.equal(a.keys.length, 5)
  assert.equal(suggestIcons('xyzzy', 'pemasukan').matched, false)
  assert.equal(suggestIcons('xyzzy', 'pemasukan').keys[0], 'briefcase')
  assert.equal(suggestIcons('xyzzy', 'pengeluaran').keys[0], 'tag')
})

check('suggestIcons: selalu 5 ikon unik yang valid, kata berimbuhan cocok', () => {
  for (const name of ['Makanan', 'Bensin & parkir', 'Gaji bulanan', 'Listrik PLN', 'Dana darurat', 'x', '   ', 'Kucing & anjing']) {
    for (const kind of ['pengeluaran', 'pemasukan']) {
      const { keys } = suggestIcons(name, kind)
      assert.equal(keys.length, 5, name)
      assert.equal(new Set(keys).size, 5, name)
      for (const k of keys) assert.ok(KEYS.has(k), `${name}: ${k}`)
    }
  }
  assert.equal(suggestIcons('Makanan').keys[0], 'utensils')
  assert.equal(suggestIcons('Bensin & parkir').keys[0], 'gas-pump')
})

check('suggestIcons: kata pendek harus persis ("air" ≠ "airline"), kata panjang boleh awalan', () => {
  assert.equal(suggestIcons('Airline').matched, false)
  assert.equal(suggestIcons('Air').keys[0], 'droplet')
  assert.equal(suggestIcons('Kopi susu').keys[0], 'mug-hot')
})

check('suggestIcons: kata kunci dua kata didahulukan ("Rumah sakit" → kesehatan)', () => {
  assert.equal(suggestIcons('Rumah sakit').keys[0], 'heart-pulse')
  assert.equal(suggestIcons('Rumah').keys[0], 'house')
  assert.equal(suggestIcons('Dana darurat').keys[0], 'piggy-bank')
})

check('withBuiltinIcons: kategori bawaan tanpa ikon selalu dapat ikon, yang sudah punya tidak diubah', () => {
  const list = [
    { id: 1, kind: 'pengeluaran', name: 'Makanan & minuman', icon: null, user_id: null },
    { id: 2, kind: 'pengeluaran', name: 'Transportasi', icon: null, user_id: null },
    { id: 3, kind: 'pengeluaran', name: 'Lainnya', icon: null, user_id: null },
    { id: 4, kind: 'pemasukan', name: 'Gaji', icon: null, user_id: null },
    { id: 5, kind: 'pemasukan', name: 'Lainnya', icon: null, user_id: null },
    { id: 6, kind: 'pengeluaran', name: 'Belanja', icon: 'gem', user_id: null },
    { id: 7, kind: 'pengeluaran', name: 'Kucing', icon: null, user_id: 'u1' },
  ]
  const out = withBuiltinIcons(list)
  for (const c of out.filter((x) => !x.user_id)) assert.ok(KEYS.has(c.icon), `${c.name}: ${c.icon}`)
  assert.equal(out[0].icon, 'utensils')
  assert.equal(out[1].icon, 'car')
  assert.equal(out[3].icon, 'briefcase')
  assert.equal(out[5].icon, 'gem')
  assert.equal(out[6].icon, null)
  assert.equal(list[0].icon, null)
})

check('withBuiltinIcons: dalam satu jenis tiap ikon dipakai sekali, antar jenis boleh sama', () => {
  const names = ['Lainnya', 'Lain-lain', 'Misc', 'Zzz', 'Qqq']
  const list = names.map((name, i) => ({ id: i, kind: 'pengeluaran', name, icon: null, user_id: null }))
  const icons = withBuiltinIcons(list).map((c) => c.icon)
  assert.equal(new Set(icons).size, icons.length)
  const lain = withBuiltinIcons([
    { id: 1, kind: 'pengeluaran', name: 'Lainnya', icon: null, user_id: null },
    { id: 2, kind: 'pemasukan', name: 'Lainnya', icon: null, user_id: null },
  ])
  assert.notEqual(lain[0].icon, null)
  assert.notEqual(lain[1].icon, null)
})

console.log(`\n${n} tes lulus`)
