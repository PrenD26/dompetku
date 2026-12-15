import assert from 'node:assert/strict'
import {
  DEFAULT_ORDER, STACKABLE, WIDGETS, defaultLayout, dropSlot, isDefault, moveTo, moveWidget, plan, readLayout, sanitize,
  setSize, setStack, setTujuan, sizeOf, stackGroups, toRows, toggleHidden, writeLayout,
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

check('bawaan gaya widget: Anggaran + Hutang sebaris, Kekayaan di tengah, tanpa tumpukan', () => {
  const p = plan(defaultLayout(), all)
  assert.deepEqual(ids(p), ['siklus', 'anggaran', 'hutang', 'kekayaan', 'tujuan', 'terbaru'])
  assert.deepEqual(p.hidden, [])
  assert.ok(isDefault(defaultLayout()))
})

check('kartu Tabungan bersama: di antara Tujuan dan Transaksi terbaru, hanya bila ada datanya', () => {
  assert.deepEqual(DEFAULT_ORDER.slice(-3), ['tujuan', 'bersama', 'terbaru'])
  assert.ok(!WIDGETS.bersama.stackable)
  assert.deepEqual(WIDGETS.bersama.sizes.map(([v]) => v), ['half', 'full'])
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
  assert.deepEqual(l.order, ['siklus', 'anggaran', 'hutang', 'tujuan', 'kekayaan', 'bersama', 'terbaru'])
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
  for (const id of ['hutang', 'tujuan', 'bersama']) assert.equal(sizeOf(l, id), 'half', id + ' bawaannya setengah baris')
  assert.equal(sizeOf(setSize(l, 'hutang', 'full'), 'hutang'), 'full')
  assert.equal(setSize(l, 'hutang', 'compact'), l)
  assert.equal(sizeOf(setSize(l, 'terbaru', '10'), 'terbaru'), '10')
  assert.equal(setSize(l, 'terbaru', '99'), l)
  assert.equal(setSize(l, 'siklus', 'full'), l)
})

check('hanya kartu setinggi hampir sama yang bisa ditumpuk: Siklus, Hutang, Tujuan', () => {
  assert.deepEqual(STACKABLE, ['siklus', 'hutang', 'tujuan'])
  assert.ok(!WIDGETS.kekayaan.stackable)
  assert.ok(!WIDGETS.anggaran.stackable, 'kartu chart anggaran di luar tumpukan')
})

const lebar = (l) => setSize(setSize(l, 'hutang', 'full'), 'tujuan', 'full')

check('tumpukan bawaan: Hutang dan Tujuan (setengah) menyatu; Siklus ini lebar jadi berdiri sendiri', () => {
  const on = setStack(defaultLayout(), true)
  assert.deepEqual(stackGroups(on, all), [{ size: 'half', ids: ['hutang', 'tujuan'] }])
  assert.deepEqual(ids(plan(on, all)), ['siklus', 'anggaran', 'stack:hutang+tujuan', 'kekayaan', 'terbaru'])
})

check('tumpukan lebar: Siklus, Hutang, Tujuan jadi satu di posisi anggota pertama', () => {
  const p = plan(lebar(setStack(defaultLayout(), true)), all)
  assert.deepEqual(ids(p), ['stack:siklus+hutang+tujuan', 'anggaran', 'kekayaan', 'terbaru'])
  assert.equal(p.shown[0].size, 'full')
})

check('tumpukan menempati posisi anggota pertama yang terlihat', () => {
  const l = toggleHidden(setStack(defaultLayout(), true), 'siklus')
  assert.deepEqual(ids(plan(l, all)), ['anggaran', 'stack:hutang+tujuan', 'kekayaan', 'terbaru'])
  const w = toggleHidden(lebar(setStack(defaultLayout(), true)), 'siklus')
  assert.deepEqual(ids(plan(w, all)), ['anggaran', 'stack:hutang+tujuan', 'kekayaan', 'terbaru'])
  assert.equal(plan(w, all).shown[1].size, 'full')
})

check('tumpukan setengah berbagi baris dengan Anggaran; Total kekayaan tidak ikut tumpukan', () => {
  const rows = toRows(plan(setStack(defaultLayout(), true), all).shown)
  assert.deepEqual(rows.map((r) => r.items.map((i) => i.id ?? 'stack')),
    [['siklus'], ['anggaran', 'stack'], ['kekayaan'], ['terbaru']])
  const wide = toRows(plan(lebar(setStack(defaultLayout(), true)), all).shown)
  assert.deepEqual(wide.map((r) => r.items.map((i) => i.id ?? 'stack')), [['stack'], ['anggaran'], ['kekayaan'], ['terbaru']])
})

check('tumpukan mengikuti urutan dan menghormati yang disembunyikan', () => {
  let l = lebar(setStack(defaultLayout(), true))
  l = toggleHidden(l, 'hutang')
  const p = plan(l, all)
  assert.deepEqual(ids(p), ['stack:siklus+tujuan', 'anggaran', 'kekayaan', 'terbaru'])
  assert.deepEqual(p.hidden, ['hutang'])
})

check('tumpukan butuh >= 2 anggota berukuran sama; satu saja tampil biasa', () => {
  let l = setStack(defaultLayout(), true)
  l = toggleHidden(toggleHidden(l, 'hutang'), 'tujuan')
  assert.ok(ids(plan(l, all)).includes('siklus'))
  assert.ok(!ids(plan(l, all)).some((x) => x.startsWith('stack')))
  const mix = setSize(setStack(defaultLayout(), true), 'hutang', 'full')
  assert.deepEqual(stackGroups(mix, all), [{ size: 'full', ids: ['siklus', 'hutang'] }], 'Tujuan setengah berdiri sendiri')
  assert.deepEqual(stackGroups(setSize(mix, 'hutang', 'half'), all), [{ size: 'half', ids: ['hutang', 'tujuan'] }])
  assert.deepEqual(stackGroups(setStack(defaultLayout(), false), all).length, 1, 'kelompok dihitung walau saklar mati')
  assert.deepEqual(ids(plan(setStack(defaultLayout(), false), all)).filter((x) => x.startsWith('stack')), [])
})

check('mode atur memecah tumpukan, lebar maupun setengah', () => {
  for (const l of [setStack(defaultLayout(), true), lebar(setStack(defaultLayout(), true))]) {
    const p = plan(l, all, true)
    assert.ok(!ids(p).some((x) => x.startsWith('stack')))
    assert.ok(ids(p).includes('hutang') && ids(p).includes('tujuan'))
  }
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

check('semua kartu bawaan: Anggaran + Hutang sebaris, Tujuan + Bersama sebaris', () => {
  const rows = toRows(plan(defaultLayout(), new Set(DEFAULT_ORDER)).shown)
  assert.deepEqual(rows.map((r) => r.items.map((i) => i.id)),
    [['siklus'], ['anggaran', 'hutang'], ['kekayaan'], ['tujuan', 'bersama'], ['terbaru']])
  assert.deepEqual(rows.map((r) => r.half), [false, true, false, true, false])
})

check('setengah sendirian tampil selebar baris: Tujuan tanpa Bersama, Hutang kosong', () => {
  const noGroup = toRows(plan(defaultLayout(), all).shown)
  assert.deepEqual(noGroup.map((r) => r.items.map((i) => i.id)),
    [['siklus'], ['anggaran', 'hutang'], ['kekayaan'], ['tujuan'], ['terbaru']])
  const noDebt = new Set(DEFAULT_ORDER.filter((id) => id !== 'hutang' && id !== 'bersama'))
  assert.deepEqual(toRows(plan(defaultLayout(), noDebt).shown).map((r) => r.items.length), [1, 1, 1, 1, 1])
})

check('widget setengah bisa dibuat lebar lewat pengaturan ukuran', () => {
  const l = setSize(defaultLayout(), 'hutang', 'full')
  const rows = toRows(plan(l, all).shown)
  assert.deepEqual(rows.map((r) => r.items.map((i) => i.id)),
    [['siklus'], ['anggaran'], ['hutang'], ['kekayaan'], ['tujuan'], ['terbaru']])
})

check('tujuanId: pilihan pengguna disimpan, dibersihkan bila rusak, dan membuat tata letak bukan bawaan', () => {
  const l = setTujuan(defaultLayout(), 'g-1')
  assert.equal(l.tujuanId, 'g-1')
  assert.ok(!isDefault(l))
  assert.equal(setTujuan(l, null).tujuanId, null)
  assert.ok(isDefault(setTujuan(l, '')))
  assert.equal(sanitize({ tujuanId: 'g-1' }).tujuanId, 'g-1')
  for (const bad of [7, {}, ['x'], '', 'x'.repeat(65)]) assert.equal(sanitize({ tujuanId: bad }).tujuanId, null)
  const st = memStore()
  writeLayout('u1', l, st)
  assert.equal(readLayout('u1', st).tujuanId, 'g-1')
  writeLayout('u1', setTujuan(l, null), st)
  assert.equal(st.m.size, 0, 'kembali otomatis = bawaan, entri dihapus')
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

check('baris: tumpukan setengah berbagi baris dengan kartu setengah', () => {
  const st = { kind: 'stack', ids: ['hutang', 'tujuan'], size: 'half' }
  assert.deepEqual(toRows([st, half('c'), full('d')]).map((r) => r.items.length), [2, 1])
  assert.deepEqual(toRows([full('a'), st]).map((r) => r.half), [false, true])
  const fullStack = { kind: 'stack', ids: ['siklus', 'tujuan'], size: 'full' }
  assert.deepEqual(toRows([fullStack, half('c')]).map((r) => r.items.length), [1, 1])
})

/* Seret-lepas (`dropSlot`). Daftar selebar 0-400, jarak 16: kartu Kecil kiri 0-192, kanan 208-400. */
const bounds = { left: 0, right: 400 }
const rc = (left, top, right, bottom) => ({ left, top, right, bottom })
const minus = (rects, id) => Object.fromEntries(Object.entries(rects).filter(([k]) => k !== id))
const rowsOf = (items) => toRows(items).map((r) => r.items.map((i) => i.id))
const place = (items, id, to) => {
  const rest = items.filter((i) => i.id !== id)
  rest.splice(to, 0, items.find((i) => i.id === id))
  return rest
}

check('seret: ruang kosong di samping kartu Kecil yang sendirian adalah tujuan yang sah', () => {
  /* [a Lebar] [b Kecil, sisi kanan kosong] [c Lebar] [d Kecil] -> seret d ke ruang kosong di samping b */
  const items = [full('a'), half('b'), full('c'), half('d')]
  const rects = { a: rc(0, 0, 400, 100), b: rc(0, 116, 192, 216), c: rc(0, 232, 400, 332), d: rc(0, 348, 192, 448) }
  const s = dropSlot(items, 'd', { x: 300, y: 160 }, minus(rects, 'd'), bounds)
  assert.equal(s.to, 2)
  assert.deepEqual(s.mark, { box: true, left: 208, top: 116, width: 192, height: 100 })
  assert.deepEqual(rowsOf(place(items, 'd', s.to)), [['a'], ['b', 'd'], ['c']])
})

const items5 = [full('a'), half('b'), half('c'), half('d'), full('e')]
const rects5 = { a: rc(0, 0, 400, 100), b: rc(0, 116, 192, 216), c: rc(208, 116, 400, 216), d: rc(0, 232, 192, 332), e: rc(0, 348, 400, 448) }

check('seret: kartu Kecil di tengah baris berpasangan -> garis tegak di celah, menurut sisi jari', () => {
  const s = dropSlot(items5, 'd', { x: 220, y: 160 }, minus(rects5, 'd'), bounds)
  assert.equal(s.to, 2, 'antara b dan c')
  assert.equal(s.mark.box, false)
  assert.equal(s.mark.left + s.mark.width / 2, 200)
  assert.equal(dropSlot(items5, 'd', { x: 10, y: 160 }, minus(rects5, 'd'), bounds).to, 1, 'sisi kiri b: sebelum b')
  assert.equal(dropSlot(items5, 'd', { x: 390, y: 160 }, minus(rects5, 'd'), bounds).to, 3, 'sisi kanan c: setelah c')
})

check('seret: kartu Lebar masuk di atas/bawah baris terdekat menurut separuh tinggi baris', () => {
  const r = minus(rects5, 'e')
  assert.equal(dropSlot(items5, 'e', { x: 300, y: 250 }, r, bounds).to, 3, 'separuh atas baris d: sebelum d')
  assert.equal(dropSlot(items5, 'e', { x: 300, y: 320 }, r, bounds).to, 4, 'separuh bawah baris d: setelah d')
  assert.equal(dropSlot(items5, 'e', { x: 10, y: -50 }, r, bounds).to, 0, 'di atas semua: paling awal')
  assert.equal(dropSlot(items5, 'a', { x: 10, y: 500 }, minus(rects5, 'a'), bounds).to, 4, 'di bawah semua: paling akhir')
})

check('seret: kartu Kecil di atas kartu Lebar masuk sebelum atau sesudahnya', () => {
  const r = minus(rects5, 'b')
  assert.equal(dropSlot(items5, 'b', { x: 200, y: 30 }, r, bounds).to, 0)
  assert.equal(dropSlot(items5, 'b', { x: 200, y: 90 }, r, bounds).to, 1)
})

check('seret: tanpa kartu lain tidak ada tujuan', () => {
  assert.equal(dropSlot([half('b')], 'b', { x: 1, y: 1 }, {}, bounds), null)
})

console.log(`\n${n} pemeriksaan lulus`)
