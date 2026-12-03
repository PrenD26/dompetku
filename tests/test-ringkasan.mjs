import assert from 'node:assert/strict'
import {
  DEFAULT_ORDER, STACKABLE, WIDGETS, defaultLayout, isDefault, moveTo, moveWidget, plan, readLayout, sanitize,
  setSize, setStack, sizeOf, toRows, toggleHidden, writeLayout,
} from '../src/lib/finance/ringkasan.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
/* Kondisi dasar = pengguna belum punya tabungan bersama: kartunya baru ada bila datanya ada. */
const all = new Set(DEFAULT_ORDER.filter((id) => id !== 'bersama'))
const ids = (p) => p.shown.map((i) => (i.kind === 'stack' ? 'stack:' + i.ids.join('+') : i.id))
const memStore = () => {
  const m = new Map()
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }
}

check('bawaan = urutan Ringkasan lama, tanpa tumpukan', () => {
  const p = plan(defaultLayout(), all)
  assert.deepEqual(ids(p), ['siklus', 'kekayaan', 'hutang', 'saldo', 'investasi', 'tujuan', 'terbaru'])
  assert.deepEqual(p.hidden, [])
  assert.ok(isDefault(defaultLayout()))
})

check('kartu Tabungan bersama: di antara Tujuan dan Transaksi terbaru, hanya bila ada datanya', () => {
  assert.deepEqual(DEFAULT_ORDER.slice(-3), ['tujuan', 'bersama', 'terbaru'])
  assert.ok(!WIDGETS.bersama.stackable && !WIDGETS.bersama.sizes)
  assert.ok(!ids(plan(defaultLayout(), all)).includes('bersama'))
  const withGroup = new Set(DEFAULT_ORDER)
  assert.deepEqual(ids(plan(defaultLayout(), withGroup)).slice(-3), ['tujuan', 'bersama', 'terbaru'])
  const hid = plan(toggleHidden(defaultLayout(), 'bersama'), withGroup)
  assert.ok(!ids(hid).includes('bersama'))
  assert.deepEqual(hid.hidden, ['bersama'])
  assert.deepEqual(sanitize({ order: ['terbaru', 'saldo'] }).order.at(-1), 'bersama')
})

check('widget tanpa data tidak digambar dan tidak masuk baki', () => {
  const avail = new Set(DEFAULT_ORDER.filter((id) => id !== 'hutang' && id !== 'siklus'))
  const l = toggleHidden(defaultLayout(), 'hutang')
  const p = plan(l, avail)
  assert.ok(!ids(p).includes('hutang'))
  assert.deepEqual(p.hidden, [])
})

check('sembunyikan lalu tampilkan lagi', () => {
  let l = toggleHidden(defaultLayout(), 'tujuan')
  assert.ok(!ids(plan(l, all)).includes('tujuan'))
  assert.deepEqual(plan(l, all).hidden, ['tujuan'])
  l = toggleHidden(l, 'tujuan')
  assert.ok(ids(plan(l, all)).includes('tujuan'))
})

check('geser naik/turun menukar dua posisi saja', () => {
  const l = moveWidget(defaultLayout(), 'saldo', -1, all)
  assert.deepEqual(l.order, ['siklus', 'kekayaan', 'saldo', 'hutang', 'investasi', 'tujuan', 'bersama', 'terbaru'])
})

check('geser melewati widget yang tidak ada datanya', () => {
  const avail = new Set(DEFAULT_ORDER.filter((id) => id !== 'hutang'))
  const l = moveWidget(defaultLayout(), 'saldo', -1, avail)
  const shown = ids(plan(l, avail))
  assert.deepEqual(shown.slice(0, 3), ['siklus', 'saldo', 'kekayaan'])
})

check('geser di ujung tidak mengubah apa pun', () => {
  const l = defaultLayout()
  assert.equal(moveWidget(l, 'siklus', -1, all), l)
  assert.equal(moveWidget(l, 'terbaru', 1, all), l)
  assert.equal(moveWidget(l, 'tidak-ada', 1, all), l)
})

check('ukuran: nilai sah diterima, asing ditolak, bawaan terbaca', () => {
  const l = defaultLayout()
  assert.equal(sizeOf(l, 'saldo'), 'half')
  assert.equal(sizeOf(l, 'terbaru'), '5')
  assert.equal(sizeOf(l, 'siklus'), null)
  assert.equal(sizeOf(setSize(l, 'terbaru', '10'), 'terbaru'), '10')
  assert.equal(setSize(l, 'terbaru', '99'), l)
  assert.equal(setSize(l, 'siklus', 'full'), l)
})

check('hanya kartu setinggi hampir sama yang bisa ditumpuk: Siklus, Hutang, Tujuan', () => {
  assert.deepEqual(STACKABLE, ['siklus', 'hutang', 'tujuan'])
  assert.ok(!WIDGETS.saldo.stackable && !WIDGETS.investasi.stackable)
})

check('tumpukan: Siklus, Hutang, Tujuan jadi satu di posisi anggota pertama', () => {
  const p = plan(setStack(defaultLayout(), true), all)
  assert.deepEqual(ids(p), ['stack:siklus+hutang+tujuan', 'kekayaan', 'saldo', 'investasi', 'terbaru'])
})

check('tumpukan menempati posisi anggota pertama yang terlihat', () => {
  const l = toggleHidden(setStack(defaultLayout(), true), 'siklus')
  assert.deepEqual(ids(plan(l, all)), ['kekayaan', 'stack:hutang+tujuan', 'saldo', 'investasi', 'terbaru'])
})

check('Saldo dan Investasi tidak ikut tumpukan dan tetap berbagi baris', () => {
  const rows = toRows(plan(setStack(defaultLayout(), true), all).shown)
  assert.deepEqual(rows.map((r) => r.items.map((i) => i.id ?? 'stack')),
    [['stack'], ['kekayaan'], ['saldo', 'investasi'], ['terbaru']])
})

check('tumpukan mengikuti urutan dan menghormati yang disembunyikan', () => {
  let l = setStack(defaultLayout(), true)
  l = toggleHidden(l, 'hutang')
  const p = plan(l, all)
  assert.deepEqual(ids(p), ['stack:siklus+tujuan', 'kekayaan', 'saldo', 'investasi', 'terbaru'])
  assert.deepEqual(p.hidden, ['hutang'])
})

check('tumpukan butuh >= 2 anggota; satu saja tampil biasa', () => {
  let l = setStack(defaultLayout(), true)
  l = toggleHidden(toggleHidden(l, 'hutang'), 'tujuan')
  assert.ok(ids(plan(l, all)).includes('siklus'))
  assert.ok(!ids(plan(l, all)).some((x) => x.startsWith('stack')))
})

check('mode atur memecah tumpukan supaya tiap kartu bisa diurutkan', () => {
  const p = plan(setStack(defaultLayout(), true), all, true)
  assert.ok(ids(p).includes('siklus') && ids(p).includes('hutang') && ids(p).includes('tujuan'))
})

check('baris: dua half berurutan berbagi baris, half sendirian tidak', () => {
  const rows = toRows(plan(defaultLayout(), all).shown)
  assert.deepEqual(rows.map((r) => r.items.map((i) => i.id)),
    [['siklus'], ['kekayaan'], ['hutang'], ['saldo', 'investasi'], ['tujuan'], ['terbaru']])
  const l = moveWidget(defaultLayout(), 'investasi', 1, all) // investasi di antara tujuan & terbaru
  const r2 = toRows(plan(l, all).shown)
  assert.deepEqual(r2.map((r) => r.items.length), [1, 1, 1, 1, 1, 1, 1])
  assert.deepEqual(toRows(plan(setSize(defaultLayout(), 'saldo', 'full'), all).shown)
    .find((r) => r.items[0].id === 'saldo').items.length, 1)
})

check('half bersebelahan lintas widget penuh tidak digabung', () => {
  let l = moveWidget(defaultLayout(), 'saldo', 1, all) // investasi, saldo
  l = moveWidget(l, 'saldo', 1, all)                   // investasi, tujuan, saldo
  const rows = toRows(plan(l, all).shown)
  assert.ok(rows.every((r) => r.items.length === 1))
})

check('sanitize: data rusak, id asing, duplikat, widget baru', () => {
  assert.deepEqual(sanitize(null), defaultLayout())
  assert.deepEqual(sanitize('x'), defaultLayout())
  const l = sanitize({ order: ['terbaru', 'x', 'terbaru', 'saldo'], hidden: ['x', 'tujuan', 'tujuan'], sizes: { saldo: 'raksasa', terbaru: '3', siklus: 'full' }, stack: 'ya' })
  assert.deepEqual(l.order.slice(0, 2), ['terbaru', 'saldo'])
  assert.equal(new Set(l.order).size, DEFAULT_ORDER.length)
  assert.deepEqual(l.hidden, ['tujuan'])
  assert.deepEqual(l.sizes, { terbaru: '3' })
  assert.equal(l.stack, false)
})

check('simpan/baca bolak-balik; bawaan menghapus entri', () => {
  const st = memStore()
  const l = setStack(toggleHidden(defaultLayout(), 'hutang'), true)
  writeLayout('u1', l, st)
  assert.deepEqual(readLayout('u1', st), l)
  assert.deepEqual(readLayout('u2', st), defaultLayout())
  writeLayout('u1', defaultLayout(), st)
  assert.equal(st.m.size, 0)
})

check('penyimpanan rusak/diblokir jatuh ke bawaan, tidak melempar', () => {
  const bad = { getItem: () => '{rusak', setItem: () => { throw new Error('penuh') }, removeItem: () => { throw new Error('x') } }
  assert.deepEqual(readLayout('u', bad), defaultLayout())
  writeLayout('u', toggleHidden(defaultLayout(), 'saldo'), bad)
  writeLayout('u', defaultLayout(), bad)
})

check('isDefault membedakan urutan, sembunyi, ukuran, tumpukan', () => {
  const d = defaultLayout()
  assert.ok(!isDefault(moveWidget(d, 'saldo', -1, all)))
  assert.ok(!isDefault(toggleHidden(d, 'saldo')))
  assert.ok(!isDefault(setSize(d, 'saldo', 'full')))
  assert.ok(!isDefault(setStack(d, true)))
  assert.ok(isDefault(setSize(d, 'saldo', 'half')))
})

check('moveTo memindah ke indeks tujuan; widget tersembunyi tetap di tempatnya', () => {
  const l = toggleHidden(defaultLayout(), 'hutang')
  const vis = new Set(DEFAULT_ORDER.filter((id) => id !== 'hutang'))
  const m = moveTo(l, 'terbaru', 0, vis)
  assert.deepEqual(ids(plan(m, all)), ['terbaru', 'siklus', 'kekayaan', 'saldo', 'investasi', 'tujuan'])
  assert.equal(m.order.indexOf('hutang'), l.order.indexOf('hutang'))
  assert.equal(new Set(m.order).size, DEFAULT_ORDER.length)
  assert.equal(moveTo(l, 'saldo', 2, vis), l)
  assert.equal(moveTo(l, 'saldo', 99, vis), l)
  assert.equal(moveTo(l, 'hutang', 0, vis), l)
})

console.log(`\n${n} pemeriksaan lulus`)
