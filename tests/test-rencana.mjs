/* Bahan halaman Rencana: `node tests/test-rencana.mjs` */
import assert from 'node:assert/strict'
import { fitSize, goalNote, goalPct, orderGoals, ringkas, rowNote, sisaPill, sisaSiklus, statusOf, topRows } from '../src/lib/finance/rencana.js'
import { openLayers } from '../src/lib/view/history.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

check('nominal ringkas: jutaan, ribuan, miliar', () => {
  assert.equal(ringkas(1450000), '1,45 jt')
  assert.equal(ringkas(1200000), '1,2 jt')
  assert.equal(ringkas(5000000), '5 jt')
  assert.equal(ringkas(12000000), '12 jt')
  assert.equal(ringkas(1150000), '1,15 jt')
  assert.equal(ringkas(450000), '450 rb')
  assert.equal(ringkas(800000), '800 rb')
  assert.equal(ringkas(123500), '123,5 rb')
  assert.equal(ringkas(2500000000), '2,5 M')
})

check('nominal ringkas: batas dan nilai kecil', () => {
  assert.equal(ringkas(0), '0')
  assert.equal(ringkas(null), '0')
  assert.equal(ringkas(750), '750')
  assert.equal(ringkas(1000), '1 rb')
  assert.equal(ringkas(999960), '1 jt', 'tidak pernah "1000 rb"')
  assert.equal(ringkas(-450000), '−450 rb')
})

check('status baris anggaran', () => {
  assert.equal(statusOf(121), 'bad')
  assert.equal(statusOf(100), 'bad')
  assert.equal(statusOf(80), 'warn')
  assert.equal(statusOf(79.9), null)
  assert.equal(statusOf(0), null)
})

check('tiga kategori teratas dan penanda perlu perhatian', () => {
  const rows = [{ pct: 121 }, { pct: 80 }, { pct: 56 }, { pct: 20 }, { pct: 5 }]
  const out = topRows(rows)
  assert.equal(out.shown.length, 3)
  assert.equal(out.alarming, true)
  assert.equal(topRows([{ pct: 50 }, { pct: 10 }]).alarming, false)
  assert.deepEqual(topRows([]), { shown: [], alarming: false })
})

check('sisa siklus: aman per hari sama dengan mockup', () => {
  const s = sisaSiklus(6000000, 3660000, 19)
  assert.equal(s.left, 2340000)
  assert.equal(s.perDay, 123157)
  assert.equal(s.over, false)
  assert.equal(Math.round(s.pct), 61)
})

check('sisa siklus: lewat batas dan tanpa anggaran', () => {
  const o = sisaSiklus(1000000, 1300000, 5)
  assert.equal(o.over, true)
  assert.equal(o.left, -300000)
  assert.equal(o.perDay, 0)
  const z = sisaSiklus(0, 0, 0)
  assert.equal(z.pct, 0)
  assert.equal(z.days, 1)
})

check('urutan tujuan: belum tercapai dulu, target terdekat dulu, tercapai terakhir', () => {
  const goals = [
    { id: 'a', target_amount: 1000, saved: 1000, target_date: '2026-12-01' },
    { id: 'b', target_amount: 5000, saved: 100 },
    { id: 'c', target_amount: 5000, saved: 100, target_date: '2027-03-01' },
    { id: 'd', target_amount: 5000, saved: 100, target_date: '2027-01-01' },
    { id: 'e', target_amount: 5000, saved: 100 },
  ]
  assert.deepEqual(orderGoals(goals).map((g) => g.id), ['d', 'c', 'b', 'e', 'a'])
  assert.deepEqual(orderGoals([]), [])
})

check('sisa siklus: total terpakai dan batas ikut dikembalikan untuk dua kotak', () => {
  const s = sisaSiklus(6000000, 3660000, 19)
  assert.equal(s.used, 3660000)
  assert.equal(s.limit, 6000000)
  assert.equal(ringkas(s.used), '3,66 jt')
  assert.equal(ringkas(s.limit), '6 jt')
})

check('keterangan kategori sama dengan mockup', () => {
  assert.deepEqual(rowNote({ used: 1450000, limit: 1200000 }), { tone: 'bad', text: 'Lewat Rp 250 rb' })
  assert.deepEqual(rowNote({ used: 1200000, limit: 1500000 }), { tone: 'warn', text: 'Hampir habis · sisa 300 rb' })
  assert.deepEqual(rowNote({ used: 450000, limit: 800000 }), { tone: 'ok', text: 'Aman · sisa 350 rb' })
  assert.deepEqual(rowNote({ used: 800000, limit: 800000 }), { tone: 'bad', text: 'Anggaran habis' })
})

check('pil sisa anggaran: aman, hati-hati, lewat batas', () => {
  assert.deepEqual(sisaPill(sisaSiklus(6000000, 3660000, 19), 'Rp 123.157'), { tone: 'ok', text: 'Aman Rp 123.157/hari' })
  assert.equal(sisaPill(sisaSiklus(1000000, 850000, 10), 'Rp 15.000').tone, 'warn')
  assert.deepEqual(sisaPill(sisaSiklus(1000000, 1300000, 5), 'Rp 0'), { tone: 'bad', text: 'Lewat batas siklus ini' })
  assert.equal(sisaPill(sisaSiklus(1000000, 1000000, 5), 'Rp 0').tone, 'bad', 'pas di batas dihitung lewat')
})

check('keterangan tujuan: sisa hari, tanpa tanggal, tercapai, terlewat', () => {
  assert.equal(goalNote({ saved: 3100000, target: 5000000, days: 51 }), 'Rp 3,1 jt dari 5 jt · 51 hari lagi')
  assert.equal(goalNote({ saved: 4200000, target: 12000000, days: 79 }), 'Rp 4,2 jt dari 12 jt · 79 hari lagi')
  assert.equal(goalNote({ saved: 1150000, target: 2000000, days: 110 }), 'Rp 1,15 jt dari 2 jt · 110 hari lagi')
  assert.equal(goalNote({ saved: 100000, target: 5000000 }), 'Rp 100 rb dari 5 jt')
  assert.equal(goalNote({ saved: 5000000, target: 5000000, days: 3 }), 'Rp 5 jt dari 5 jt · tercapai')
  assert.equal(goalNote({ saved: 100000, target: 5000000, days: 0 }), 'Rp 100 rb dari 5 jt · target hari ini')
  assert.equal(goalNote({ saved: 100000, target: 5000000, days: -4 }), 'Rp 100 rb dari 5 jt · terlewat 4 hari')
})

check('persen tujuan: dibulatkan, 100 hanya bila tercapai', () => {
  assert.equal(goalPct(3100000, 5000000), 62)
  assert.equal(goalPct(4200000, 12000000), 35)
  assert.equal(goalPct(1150000, 2000000), 58)
  assert.equal(goalPct(4990000, 5000000), 99)
  assert.equal(goalPct(5000000, 5000000), 100)
  assert.equal(goalPct(6000000, 5000000), 100)
  assert.equal(goalPct(100, 0), 0)
})

check('ukuran angka besar mengecil bila nominal panjang', () => {
  const tiers = [[12, 'besar'], [14, 'sedang'], [99, 'kecil']]
  assert.equal(fitSize('Rp 2.340.000', tiers), 'besar')
  assert.equal(fitSize('Rp 12.340.000', tiers), 'sedang')
  assert.equal(fitSize('Rp 123.400.000', tiers), 'sedang')
  assert.equal(fitSize('Rp 1.234.000.000', tiers), 'kecil')
  assert.equal(fitSize('x'.repeat(200), tiers), 'kecil', 'lebih panjang dari semua tingkat tetap memakai yang terkecil')
})

check('lapisan sub-halaman Rencana ikut dihitung saat pindah menu', () => {
  globalThis.history = { state: { sub: true, view: true } }
  assert.equal(openLayers(), 2)
  globalThis.history = { state: { sub: true } }
  assert.equal(openLayers(), 1)
  delete globalThis.history
})

console.log(`${n} pengecekan lulus`)
