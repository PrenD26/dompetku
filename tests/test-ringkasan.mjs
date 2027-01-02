import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  DEFAULT_ORDER, WIDGETS, defaultLayout, dropSlot, isDefault, leaveStack, moveTo, moveWidget, plan, readLayout, sanitize,
  setSize, setTujuan, sizeOf, stackCandidates, stackOf, stackWith, toRows, toggleHidden, unstack, writeLayout,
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
  assert.deepEqual(ids(p), ['aman', 'prediksi', 'siklus', 'jatah', 'saran', 'cepat', 'anggaran', 'hutang', 'kekayaan', 'tujuan', 'tagihan', 'kategori', 'bulanan', 'minggu', 'portofolio', 'rasio', 'langganan', 'kesehatan', 'boros', 'catat', 'terbaru'])
  assert.deepEqual(p.hidden, [])
  assert.ok(isDefault(defaultLayout()))
})

check('kartu Tabungan bersama: di antara Tujuan dan Tagihan, hanya bila ada datanya', () => {
  const at = DEFAULT_ORDER.indexOf('bersama')
  assert.deepEqual(DEFAULT_ORDER.slice(at - 1, at + 2), ['tujuan', 'bersama', 'tagihan'])
  assert.deepEqual(WIDGETS.bersama.sizes.map(([v]) => v), ['half', 'full'])
  assert.ok(!ids(plan(defaultLayout(), all)).includes('bersama'))
  const withGroup = new Set(DEFAULT_ORDER)
  const shown = ids(plan(defaultLayout(), withGroup))
  const i = shown.indexOf('bersama')
  assert.deepEqual(shown.slice(i - 1, i + 2), ['tujuan', 'bersama', 'tagihan'])
  const hid = plan(toggleHidden(defaultLayout(), 'bersama'), withGroup)
  assert.ok(!ids(hid).includes('bersama'))
  assert.deepEqual(hid.hidden, ['bersama'])
  assert.deepEqual(sanitize({ order: ['terbaru', 'tujuan'] }).order.slice(0, 4), ['aman', 'prediksi', 'terbaru', 'tujuan'])
  assert.equal(sanitize({ order: ['terbaru', 'tujuan'] }).order.at(-1), 'catat')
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
  assert.deepEqual(l.order, ['aman', 'prediksi', 'siklus', 'jatah', 'saran', 'cepat', 'anggaran', 'hutang', 'tujuan', 'kekayaan', 'bersama', 'tagihan', 'kategori', 'bulanan', 'minggu', 'portofolio', 'rasio', 'langganan', 'kesehatan', 'boros', 'catat', 'terbaru'])
})

check('geser melewati widget yang tidak ada datanya', () => {
  const avail = new Set(DEFAULT_ORDER.filter((id) => id !== 'hutang'))
  const l = moveWidget(defaultLayout(), 'tujuan', -1, avail)
  const shown = ids(plan(l, avail))
  assert.deepEqual(shown.slice(0, 6), ['aman', 'prediksi', 'siklus', 'jatah', 'saran', 'cepat', 'anggaran', 'tujuan'])
  assert.equal(l.order.indexOf('hutang'), defaultLayout().order.indexOf('hutang'), 'widget tanpa data tetap di posisinya')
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

const stackIds = (p) => ids(p).filter((x) => x.startsWith('stack'))

check('tumpukan: widget seukuran mana pun bisa ditumpuk, berapa pun tumpukannya', () => {
  const l1 = stackWith(defaultLayout(), 'hutang', ['tujuan'], all)
  assert.deepEqual(l1.stacks, [['hutang', 'tujuan']])
  const l2 = stackWith(l1, 'rasio', ['langganan', 'minggu'], all)
  assert.deepEqual(l2.stacks, [['hutang', 'tujuan'], ['minggu', 'rasio', 'langganan']])
  const p = plan(l2, all)
  assert.deepEqual(stackIds(p), ['stack:hutang+tujuan', 'stack:minggu+rasio+langganan'])
  const shown = ids(p)
  assert.equal(shown.indexOf('stack:hutang+tujuan'), shown.indexOf('anggaran') + 1, 'anggota disusun bersebelahan di posisi anggota pertama')
  assert.deepEqual(toRows(p.shown).find((r) => r.items.some((i) => i.kind === 'stack' && i.ids[0] === 'hutang')).items.map((i) => i.id), ['anggaran', 'hutang'], 'tumpukan setengah sebaris dengan kartu setengah')
})

check('tumpukan: hanya selebar sama; Transaksi terbaru tidak bisa ikut', () => {
  const d = defaultLayout()
  assert.ok(!stackCandidates(d, 'hutang', all).includes('siklus'), 'Siklus lebar, Hutang kecil')
  assert.ok(stackCandidates(d, 'hutang', all).includes('tagihan'))
  assert.ok(stackCandidates(d, 'siklus', all).includes('jatah'))
  assert.ok(!stackCandidates(d, 'siklus', all).includes('terbaru'))
  assert.deepEqual(stackCandidates(d, 'terbaru', all), [])
  assert.equal(stackWith(d, 'hutang', ['siklus'], all), d, 'beda lebar ditolak')
  assert.equal(stackWith(d, 'terbaru', ['kekayaan'], all), d)
  const l = stackWith(d, 'hutang', ['tujuan'], all)
  assert.ok(!stackCandidates(l, 'anggaran', all).includes('hutang'), 'anggota tumpukan lain tidak ditawarkan')
  assert.ok(!stackCandidates(l, 'hutang', all).includes('tujuan'), 'yang sudah sekelompok tidak ditawarkan lagi')
})

check('tumpukan: tambah anggota ke tumpukan yang ada', () => {
  const l = stackWith(stackWith(defaultLayout(), 'hutang', ['tujuan'], all), 'hutang', ['tagihan'], all)
  assert.deepEqual(l.stacks, [['hutang', 'tujuan', 'tagihan']])
  assert.deepEqual(stackOf(l, 'tagihan'), ['hutang', 'tujuan', 'tagihan'])
})

check('tumpukan: sembunyi mengeluarkan anggota; tanpa data tampil biasa; tinggal satu bubar', () => {
  const l = stackWith(defaultLayout(), 'hutang', ['tujuan', 'tagihan'], all)
  const h = toggleHidden(l, 'tujuan')
  assert.deepEqual(h.stacks, [['hutang', 'tagihan']])
  assert.deepEqual(h.order.slice(h.order.indexOf('hutang'), h.order.indexOf('hutang') + 2), ['hutang', 'tagihan'], 'sisa anggota tetap bersebelahan')
  assert.deepEqual(toggleHidden(h, 'tagihan').stacks, [])
  const noDebt = new Set([...all].filter((x) => x !== 'hutang' && x !== 'tagihan'))
  const p = plan(l, noDebt)
  assert.ok(ids(p).includes('tujuan') && stackIds(p).length === 0, 'tersisa satu anggota: tampil sebagai kartu biasa')
})

check('tumpukan: ganti ukuran anggota mengeluarkannya; ukuran yang selebar sama tetap ikut', () => {
  const l = stackWith(defaultLayout(), 'hutang', ['tujuan', 'anggaran'], all)
  assert.deepEqual(l.stacks, [['anggaran', 'hutang', 'tujuan']])
  assert.deepEqual(setSize(l, 'tujuan', 'full').stacks, [['anggaran', 'hutang']])
  const k = stackWith(defaultLayout(), 'jatah', ['siklus', 'kekayaan'], all)
  assert.deepEqual(setSize(k, 'kekayaan', 'compact').stacks, k.stacks, 'Ringkas tetap selebar baris')
})

check('tumpukan: bergerak utuh sebagai satu blok', () => {
  const l = stackWith(defaultLayout(), 'hutang', ['tujuan'], all)
  assert.deepEqual(moveWidget(l, 'hutang', -1, all).order.slice(3, 7), ['cepat', 'hutang', 'tujuan', 'anggaran'])
  assert.deepEqual(moveWidget(l, 'hutang', 1, all).order.slice(4, 8), ['anggaran', 'kekayaan', 'hutang', 'tujuan'])
  assert.deepEqual(moveTo(l, 'hutang', 0, all).order.slice(0, 3), ['hutang', 'tujuan', 'siklus'])
  assert.equal(moveWidget(moveTo(l, 'hutang', 0, all), 'hutang', -1, all).order[0], 'hutang', 'di ujung tidak bergerak')
})

check('tumpukan: keluarkan satu anggota, pisahkan semua', () => {
  const l = stackWith(defaultLayout(), 'hutang', ['tujuan', 'tagihan'], all)
  assert.deepEqual(leaveStack(l, 'tujuan').stacks, [['hutang', 'tagihan']])
  assert.deepEqual(leaveStack(leaveStack(l, 'tujuan'), 'hutang').stacks, [])
  assert.deepEqual(unstack(l, 'tujuan').stacks, [])
  assert.equal(unstack(defaultLayout(), 'hutang').stacks.length, 0)
})

check('migrasi: saklar tumpuk lama jadi tumpukan yang sama', () => {
  assert.deepEqual(sanitize({ stack: true }).stacks, [['hutang', 'tujuan']])
  assert.deepEqual(sanitize({ stack: true, sizes: { hutang: 'full', tujuan: 'full' } }).stacks, [['siklus', 'hutang', 'tujuan']])
  assert.deepEqual(sanitize({ stack: false }).stacks, [])
  assert.equal(sanitize({ stack: true }).stack, undefined, 'saklar lama tidak dibawa')
})

check('sanitize: tumpukan rusak dibuang (id asing, beda lebar, tersembunyi, tumpang tindih, solo)', () => {
  const l = sanitize({ stacks: [['hutang', 'x', 'tujuan'], ['tujuan', 'tagihan'], ['siklus', 'hutang'], 'a', ['terbaru', 'kekayaan'], ['rasio']], hidden: ['tagihan'] })
  assert.deepEqual(l.stacks, [['hutang', 'tujuan']])
  assert.deepEqual(sanitize({ stacks: [['tujuan', 'hutang']] }).stacks, [['hutang', 'tujuan']], 'diurutkan menurut halaman')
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
    [['siklus'], ['jatah'], ['saran'], ['cepat'], ['anggaran', 'hutang'], ['kekayaan'], ['tujuan', 'bersama'], ['tagihan', 'kategori'], ['bulanan'], ['minggu', 'portofolio'], ['rasio', 'langganan'], ['kesehatan'], ['boros'], ['catat'], ['terbaru']])
  assert.deepEqual(rows.map((r) => r.half), [false, false, false, false, true, false, true, true, false, true, true, false, false, false, false])
})

check('pasangan setengah: Tujuan tanpa Bersama, Hutang kosong', () => {
  const noGroup = toRows(plan(defaultLayout(), all).shown)
  assert.deepEqual(noGroup.map((r) => r.items.map((i) => i.id)),
    [['siklus'], ['jatah'], ['saran'], ['cepat'], ['anggaran', 'hutang'], ['kekayaan'], ['tujuan', 'tagihan'], ['kategori'], ['bulanan'], ['minggu', 'portofolio'], ['rasio', 'langganan'], ['kesehatan'], ['boros'], ['catat'], ['terbaru']])
  const noDebt = new Set(DEFAULT_ORDER.filter((id) => id !== 'hutang' && id !== 'bersama'))
  assert.deepEqual(toRows(plan(defaultLayout(), noDebt).shown).map((r) => r.items.length), [1, 1, 1, 1, 1, 1, 2, 1, 1, 2, 2, 1, 1, 1, 1])
})

check('widget setengah bisa dibuat lebar lewat pengaturan ukuran', () => {
  const l = setSize(defaultLayout(), 'hutang', 'full')
  const rows = toRows(plan(l, all).shown)
  assert.deepEqual(rows.map((r) => r.items.map((i) => i.id)),
    [['siklus'], ['jatah'], ['saran'], ['cepat'], ['anggaran'], ['hutang'], ['kekayaan'], ['tujuan', 'tagihan'], ['kategori'], ['bulanan'], ['minggu', 'portofolio'], ['rasio', 'langganan'], ['kesehatan'], ['boros'], ['catat'], ['terbaru']])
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
  assert.deepEqual(l.stacks, [], 'saklar lama tanpa pasangan tidak membuat tumpukan')
})

check('sanitize: data rusak, id asing, duplikat, widget baru', () => {
  assert.deepEqual(sanitize(null), defaultLayout())
  assert.deepEqual(sanitize('x'), defaultLayout())
  const l = sanitize({ order: ['terbaru', 'x', 'terbaru', 'tujuan'], hidden: ['x', 'tujuan', 'tujuan'], sizes: { kekayaan: 'raksasa', terbaru: '3', siklus: 'full' }, stack: 'ya' })
  assert.deepEqual(l.order.slice(0, 4), ['aman', 'prediksi', 'terbaru', 'tujuan'])
  assert.equal(new Set(l.order).size, DEFAULT_ORDER.length)
  assert.deepEqual(l.hidden, ['tujuan'])
  assert.deepEqual(l.sizes, { terbaru: '3' })
  assert.deepEqual(l.stacks, [])
})

check('tata letak lama: kartu anggaran masuk tepat di bawah Siklus ini', () => {
  const l = sanitize({ order: ['terbaru', 'siklus', 'kekayaan'] })
  assert.deepEqual(l.order.slice(0, 7), ['terbaru', 'siklus', 'jatah', 'saran', 'cepat', 'anggaran', 'kekayaan'])
  assert.equal(sanitize({ order: ['terbaru', 'tujuan'] }).order.at(-1), 'catat', 'widget lain tetap di akhir')
})

check('simpan/baca bolak-balik; bawaan menghapus entri', () => {
  const st = memStore()
  const l = stackWith(toggleHidden(defaultLayout(), 'tagihan'), 'hutang', ['tujuan'], all)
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
  assert.ok(!isDefault(stackWith(d, 'hutang', ['tujuan'], all)))
  assert.ok(isDefault(setSize(d, 'kekayaan', 'full')))
})

check('moveTo memindah ke indeks tujuan; widget tersembunyi tetap di tempatnya', () => {
  const l = toggleHidden(defaultLayout(), 'hutang')
  const vis = new Set(DEFAULT_ORDER.filter((id) => id !== 'hutang'))
  const m = moveTo(l, 'terbaru', 0, vis)
  assert.deepEqual(ids(plan(m, all)), ['terbaru', 'siklus', 'jatah', 'saran', 'cepat', 'anggaran', 'kekayaan', 'tujuan', 'tagihan', 'kategori', 'bulanan', 'minggu', 'portofolio', 'rasio', 'langganan', 'kesehatan', 'boros', 'catat'])
  assert.equal(m.order.indexOf('hutang'), l.order.indexOf('hutang'))
  assert.equal(new Set(m.order).size, DEFAULT_ORDER.length)
  assert.equal(moveTo(l, 'jatah', 1, vis), l)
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

check('gaya widget dipilih di Antarmuka: HP lewat lembar berisi kartu bergambar', () => {
  const settings = readFileSync(new URL('../src/components/settings/Settings.jsx', import.meta.url), 'utf8')
  const cards = readFileSync(new URL('../src/components/settings/WidgetStyleCards.jsx', import.meta.url), 'utf8')
  const sheet = readFileSync(new URL('../src/components/settings/ChoiceSheet.jsx', import.meta.url), 'utf8')
  assert.ok(settings.includes("setChoice('widget')") && settings.includes("heldChoice.data === 'widget'"), 'baris Gaya widget membuka lembar')
  assert.ok(settings.includes('options={WIDGET_STYLES}') && settings.includes('previews: WIDGET_PREVIEWS'), 'lembar memakai kartu pratinjau')
  assert.ok(!settings.includes('<Section label="Gaya widget">'), 'tidak lagi bagian tersendiri')
  assert.ok(sheet.includes('OptionCards'), 'lembar pilihan mendukung kartu')
  assert.ok(cards.includes('WidgetBersihPreview') && cards.includes('WidgetIlustrasiPreview'), 'satu pratinjau per gaya')
  assert.ok(cards.includes('SCENES[name]'), 'pratinjau Ilustrasi memakai adegan widget asli')
})

check('mode atur: moveTo diteruskan hook dan updater yang salah ditolak', () => {
  const hook = readFileSync(new URL('../src/pages/dashboard/useRingkasanLayout.js', import.meta.url), 'utf8')
  const ret = hook.slice(hook.indexOf('return {'))
  /* Seret widget memanggil `moveTo`; dulu ia tidak dikembalikan hook, jadi pemanggilnya jatuh ke
     `window.moveTo` yang mengembalikan undefined → tata letak jadi undefined dan layar kosong. */
  for (const name of ['moveTo', 'moveWidget', 'setSize', 'setTujuan', 'toggleHidden']) {
    assert.ok(new RegExp('\\b' + name + '\\b').test(ret), `hook harus mengembalikan ${name}`)
  }
  assert.match(hook, /typeof next !== 'object'/, 'changeLayout menolak hasil updater yang bukan tata letak')
  const dash = readFileSync(new URL('../src/pages/Dashboard.jsx', import.meta.url), 'utf8')
  assert.match(dash, /moveWidget, moveTo, setSize/, 'Dashboard mengambil moveTo dari hook, bukan variabel global')
})

check('mode atur: chip kontrol dan penanda seret tidak memakai text-white di atas bg-ink', () => {
  const src = readFileSync(new URL('../src/components/budget/RingkasanEditor.jsx', import.meta.url), 'utf8')
  assert.ok(!/bg-ink[^"'`]*text-white/.test(src), 'di mode gelap --ink terang, jadi text-white tak terbaca')
  assert.ok(src.includes('wgt-mark') && src.includes('wgt-hole') && src.includes('wgt-ghost'), 'penanda, lubang, dan bayangan seret ada')
  const css = readFileSync(new URL('../src/styles/widget.css', import.meta.url), 'utf8')
  for (const cls of ['.wgt-ghost', '.wgt-hole', '.wgt-mark']) assert.ok(css.includes(cls), `${cls} punya gaya`)
})

console.log(`\n${n} pemeriksaan lulus`)
