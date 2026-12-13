import assert from 'node:assert/strict'
import {
  DEFAULT_ORDER, STACKABLE, WIDGETS, defaultLayout, isDefault, moveTo, moveWidget, plan, readLayout, sanitize,
  setSize, setStack, sizeOf, stackGroups, toRows, toggleHidden, writeLayout,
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

check('bawaan = urutan Ringkasan lama plus kartu anggaran, tanpa tumpukan', () => {
  const p = plan(defaultLayout(), all)
  assert.deepEqual(ids(p), ['siklus', 'anggaran', 'kekayaan', 'hutang', 'tujuan', 'terbaru'])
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
  assert.deepEqual(sanitize({ order: ['terbaru', 'tujuan'] }).order.at(-1), 'bersama')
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
  const l = moveWidget(defaultLayout(), 'tujuan', -1, all)
  assert.deepEqual(l.order, ['siklus', 'anggaran', 'kekayaan', 'tujuan', 'hutang', 'bersama', 'terbaru'])
})

check('geser melewati widget yang tidak ada datanya', () => {
  const avail = new Set(DEFAULT_ORDER.filter((id) => id !== 'hutang'))
  const l = moveWidget(defaultLayout(), 'tujuan', -1, avail)
  const shown = ids(plan(l, avail))
  assert.deepEqual(shown.slice(0, 3), ['siklus', 'anggaran', 'tujuan'])
})

check('geser di ujung tidak mengubah apa pun', () => {
  const l = defaultLayout()
  assert.equal(moveWidget(l, 'siklus', -1, all), l)
  assert.equal(moveWidget(l, 'terbaru', 1, all), l)
  assert.equal(moveWidget(l, 'tidak-ada', 1, all), l)
})

check('ukuran: nilai sah diterima, asing ditolak, bawaan terbaca', () => {
  const l = defaultLayout()
  assert.equal(sizeOf(l, 'kekayaan'), 'full')
  assert.equal(sizeOf(l, 'terbaru'), '5')
  assert.equal(sizeOf(l, 'siklus'), null)
  assert.equal(sizeOf(l, 'anggaran'), 'half', 'kartu chart selebar setengah baris')
  assert.equal(sizeOf(setSize(l, 'terbaru', '10'), 'terbaru'), '10')
  assert.equal(setSize(l, 'terbaru', '99'), l)
  assert.equal(setSize(l, 'siklus', 'full'), l)
})

check('hanya kartu setinggi hampir sama yang bisa ditumpuk: Siklus, Hutang, Tujuan', () => {
  assert.deepEqual(STACKABLE, ['siklus', 'hutang', 'tujuan'])
  assert.ok(!WIDGETS.kekayaan.stackable)
  assert.ok(!WIDGETS.anggaran.stackable, 'kartu chart anggaran di luar tumpukan')
})

check('tumpukan: Siklus, Hutang, Tujuan jadi satu di posisi anggota pertama', () => {
  const p = plan(setStack(defaultLayout(), true), all)
  assert.deepEqual(ids(p), ['stack:siklus+hutang+tujuan', 'anggaran', 'kekayaan', 'terbaru'])
})

check('tumpukan menempati posisi anggota pertama yang terlihat', () => {
  const l = toggleHidden(setStack(defaultLayout(), true), 'siklus')
  assert.deepEqual(ids(plan(l, all)), ['anggaran', 'kekayaan', 'stack:hutang+tujuan', 'terbaru'])
})

check('Total kekayaan tidak ikut tumpukan dan tampil selebar baris', () => {
  const rows = toRows(plan(setStack(defaultLayout(), true), all).shown)
  assert.deepEqual(rows.map((r) => r.items.map((i) => i.id ?? 'stack')),
    [['stack'], ['anggaran'], ['kekayaan'], ['terbaru']])
})

check('tumpukan mengikuti urutan dan menghormati yang disembunyikan', () => {
  let l = setStack(defaultLayout(), true)
  l = toggleHidden(l, 'hutang')
  const p = plan(l, all)
  assert.deepEqual(ids(p), ['stack:siklus+tujuan', 'anggaran', 'kekayaan', 'terbaru'])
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

/* Belum ada kartu `half` di WIDGETS; aturan baris diuji dengan item buatan. */
const half = (id) => ({ kind: 'widget', id, size: 'half' })
const full = (id) => ({ kind: 'widget', id, size: 'full' })

check('baris: dua half berurutan berbagi baris, half sendirian tidak', () => {
  assert.deepEqual(toRows([full('a'), half('b'), half('c'), full('d')]).map((r) => r.items.map((i) => i.id)),
    [['a'], ['b', 'c'], ['d']])
  assert.deepEqual(toRows([half('b'), full('a'), half('c')]).map((r) => r.items.length), [1, 1, 1])
  assert.deepEqual(toRows([half('b'), half('c'), half('d')]).map((r) => r.items.length), [2, 1])
})

check('semua kartu bawaan: anggaran setengah baris, sisanya selebar baris', () => {
  const rows = toRows(plan(defaultLayout(), all).shown)
  assert.deepEqual(rows.map((r) => r.items.map((i) => i.id)),
    [['siklus'], ['anggaran'], ['kekayaan'], ['hutang'], ['tujuan'], ['terbaru']])
  assert.deepEqual(rows.map((r) => r.half), [false, true, false, false, false, false])
})

check('tata letak lama yang memuat saldo/investasi dibersihkan tanpa merusak sisanya', () => {
  const old = { order: ['terbaru', 'saldo', 'siklus', 'investasi'], hidden: ['saldo', 'tujuan'], sizes: { saldo: 'full', investasi: 'half', terbaru: '3' }, stack: true }
  const l = sanitize(old)
  assert.ok(!l.order.includes('saldo') && !l.order.includes('investasi'))
  assert.deepEqual(l.order.slice(0, 2), ['terbaru', 'siklus'])
  assert.equal(new Set(l.order).size, DEFAULT_ORDER.length)
  assert.deepEqual(l.hidden, ['tujuan'])
  assert.deepEqual(l.sizes, { terbaru: '3' })
  assert.equal(l.stack, true)
})

check('sanitize: data rusak, id asing, duplikat, widget baru', () => {
  assert.deepEqual(sanitize(null), defaultLayout())
  assert.deepEqual(sanitize('x'), defaultLayout())
  const l = sanitize({ order: ['terbaru', 'x', 'terbaru', 'tujuan'], hidden: ['x', 'tujuan', 'tujuan'], sizes: { kekayaan: 'raksasa', terbaru: '3', siklus: 'full' }, stack: 'ya' })
  assert.deepEqual(l.order.slice(0, 2), ['terbaru', 'tujuan'])
  assert.equal(new Set(l.order).size, DEFAULT_ORDER.length)
  assert.deepEqual(l.hidden, ['tujuan'])
  assert.deepEqual(l.sizes, { terbaru: '3' })
  assert.equal(l.stack, false)
})

check('tata letak lama: kartu anggaran masuk tepat di bawah Siklus ini', () => {
  const l = sanitize({ order: ['terbaru', 'siklus', 'kekayaan'] })
  assert.deepEqual(l.order.slice(0, 4), ['terbaru', 'siklus', 'anggaran', 'kekayaan'])
  assert.deepEqual(sanitize({ order: ['terbaru', 'tujuan'] }).order.at(-1), 'bersama', 'widget lain tetap di akhir')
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
  writeLayout('u', toggleHidden(defaultLayout(), 'tujuan'), bad)
  writeLayout('u', defaultLayout(), bad)
})

check('isDefault membedakan urutan, sembunyi, ukuran, tumpukan', () => {
  const d = defaultLayout()
  assert.ok(!isDefault(moveWidget(d, 'tujuan', -1, all)))
  assert.ok(!isDefault(toggleHidden(d, 'tujuan')))
  assert.ok(!isDefault(setSize(d, 'kekayaan', 'compact')))
  assert.ok(!isDefault(setStack(d, true)))
  assert.ok(isDefault(setSize(d, 'kekayaan', 'full')))
})

check('moveTo memindah ke indeks tujuan; widget tersembunyi tetap di tempatnya', () => {
  const l = toggleHidden(defaultLayout(), 'hutang')
  const vis = new Set(DEFAULT_ORDER.filter((id) => id !== 'hutang'))
  const m = moveTo(l, 'terbaru', 0, vis)
  assert.deepEqual(ids(plan(m, all)), ['terbaru', 'siklus', 'anggaran', 'kekayaan', 'tujuan'])
  assert.equal(m.order.indexOf('hutang'), l.order.indexOf('hutang'))
  assert.equal(new Set(m.order).size, DEFAULT_ORDER.length)
  assert.equal(moveTo(l, 'anggaran', 1, vis), l)
  assert.equal(moveTo(l, 'kekayaan', 99, vis), l)
  assert.equal(moveTo(l, 'hutang', 0, vis), l)
})

/* Hutang dan Tujuan belum punya pilihan ukuran di WIDGETS (baru di fase berikutnya); ukuran dipasang
   sementara supaya aturan tumpukan per ukuran bisa diuji, lalu dikembalikan. */
const withSizes = (fn) => {
  const keep = ['hutang', 'tujuan'].map((id) => [id, WIDGETS[id].sizes])
  for (const [id] of keep) WIDGETS[id].sizes = [['full', 'Lebar'], ['half', 'Kecil']]
  try { fn() } finally { for (const [id, s] of keep) { if (s === undefined) delete WIDGETS[id].sizes; else WIDGETS[id].sizes = s } }
}

check('tumpukan per ukuran: kartu berukuran sama menyatu, ukuran lain berdiri sendiri', () => withSizes(() => {
  const on = setStack(defaultLayout(), true)
  assert.deepEqual(stackGroups(on, all), [{ size: 'full', ids: ['siklus', 'hutang', 'tujuan'] }])

  const small = setSize(setSize(on, 'hutang', 'half'), 'tujuan', 'half')
  assert.deepEqual(stackGroups(small, all), [{ size: 'half', ids: ['hutang', 'tujuan'] }], 'Siklus ini sendirian: tidak ditumpuk')
  assert.deepEqual(ids(plan(small, all)), ['siklus', 'anggaran', 'kekayaan', 'stack:hutang+tujuan', 'terbaru'])
  assert.equal(plan(small, all).shown[3].size, 'half')

  const mix = setSize(on, 'hutang', 'half')
  assert.deepEqual(ids(plan(mix, all)), ['stack:siklus+tujuan', 'anggaran', 'kekayaan', 'hutang', 'terbaru'])
}))

check('tumpukan mati bila tidak ada dua kartu berukuran sama', () => withSizes(() => {
  const l = setSize(setStack(defaultLayout(), true), 'hutang', 'half')
  const hid = toggleHidden(l, 'tujuan')
  assert.deepEqual(stackGroups(hid, all), [])
  assert.deepEqual(ids(plan(hid, all)), ['siklus', 'anggaran', 'kekayaan', 'hutang', 'terbaru'])
  assert.deepEqual(stackGroups(setStack(defaultLayout(), false), all).length, 1, 'kelompok dihitung walau saklar mati')
  assert.deepEqual(ids(plan(setStack(defaultLayout(), false), all)).filter((x) => x.startsWith('stack')), [])
}))

check('mode atur memecah tumpukan setengah juga', () => withSizes(() => {
  const small = setSize(setSize(setStack(defaultLayout(), true), 'hutang', 'half'), 'tujuan', 'half')
  assert.ok(!ids(plan(small, all, true)).some((x) => x.startsWith('stack')))
}))

check('baris: tumpukan setengah berbagi baris dengan kartu setengah', () => {
  const st = { kind: 'stack', ids: ['hutang', 'tujuan'], size: 'half' }
  assert.deepEqual(toRows([st, half('c'), full('d')]).map((r) => r.items.length), [2, 1])
  assert.deepEqual(toRows([full('a'), st]).map((r) => r.half), [false, true])
  const fullStack = { kind: 'stack', ids: ['siklus', 'tujuan'], size: 'full' }
  assert.deepEqual(toRows([fullStack, half('c')]).map((r) => r.items.length), [1, 1])
})

console.log(`\n${n} pemeriksaan lulus`)
