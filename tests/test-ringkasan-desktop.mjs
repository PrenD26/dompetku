import assert from 'node:assert/strict'
import { DEFAULT_ORDER, defaultLayout, plan, setSize, desktopRows, spanOf } from '../src/lib/finance/ringkasan.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const rowsOf = (layout, avail) => desktopRows(plan(layout, new Set(avail)).shown)
const sig = (rows) => rows.map((r) => r.items.map((x) => `${x.it.id}:${x.span}`).join(' ') + (r.side.length ? ' | ' + r.side.map((s) => s.id).join('+') : ''))

check('lebar kartu: Siklus 8, Transaksi terbaru 12, Kekayaan 4, Kecil 3, Lebar bawaan 4', () => {
  const p = plan(defaultLayout(), new Set(DEFAULT_ORDER)).shown
  const by = Object.fromEntries(p.map((it) => [it.id, spanOf(it)]))
  assert.equal(by.siklus, 8)
  assert.equal(by.terbaru, 12)
  assert.equal(by.kekayaan, 4)
  assert.equal(by.anggaran, 3)
  assert.equal(by.saran, 4)
})

check('ukuran pilihan pengguna tidak mengubah lebar di desktop', () => {
  const l = setSize(defaultLayout(), 'anggaran', 'full')
  const it = plan(l, new Set(DEFAULT_ORDER)).shown.find((x) => x.id === 'anggaran')
  assert.equal(it.size, 'full')
  assert.equal(spanOf(it), 3)
})

check('urutan bawaan: Siklus + Kekayaan, kartu Kecil empat sebaris, Transaksi terbaru satu baris penuh', () => {
  assert.deepEqual(sig(rowsOf(defaultLayout(), DEFAULT_ORDER)), [
    'siklus:8 kekayaan:4',
    'jatah:4 saran:4 cepat:4',
    'anggaran:3 hutang:3 tujuan:3 bersama:3',
    'tagihan:3 kategori:3 minggu:3 portofolio:3',
    'bulanan:4 boros:4 catat:4',
    'rasio:3 langganan:3',
    'terbaru:12',
  ])
})

check('tiap baris memuat paling banyak 12 kolom dan semua kartu muncul sekali', () => {
  const avail = DEFAULT_ORDER.filter((id) => id !== 'bersama')
  const rows = rowsOf(defaultLayout(), avail)
  for (const r of rows) assert.ok(r.items.reduce((a, x) => a + x.span, r.side.length ? 4 : 0) <= 12)
  const got = rows.flatMap((r) => [...r.items.map((x) => x.it.id), ...r.side.map((s) => s.id)]).sort()
  assert.deepEqual(got, [...avail].sort())
})

check('Kekayaan disembunyikan: Siklus mendapat kolom samping dua kartu bertumpuk', () => {
  const avail = DEFAULT_ORDER.filter((id) => id !== 'kekayaan')
  assert.equal(sig(rowsOf(defaultLayout(), avail))[0], 'siklus:8 | jatah+saran')
})

check('Transaksi terbaru selalu satu baris penuh, kartu lain tidak ikut', () => {
  const l = { ...defaultLayout(), order: ['terbaru', ...DEFAULT_ORDER.filter((id) => id !== 'terbaru')] }
  const rows = sig(rowsOf(l, DEFAULT_ORDER))
  assert.equal(rows[0], 'terbaru:12')
  assert.equal(rows[1], 'siklus:8 kekayaan:4')
})

check('kartu Kecil yang tersisa tidak ditarik melebar', () => {
  const rows = rowsOf(defaultLayout(), ['anggaran', 'hutang', 'tujuan', 'bersama', 'tagihan'])
  assert.deepEqual(sig(rows), ['anggaran:3 hutang:3 tujuan:3 bersama:3', 'tagihan:3'])
})

check('tanpa kartu: tidak ada baris', () => {
  assert.deepEqual(desktopRows([]), [])
})

console.log(`\n${n} pemeriksaan lulus`)
