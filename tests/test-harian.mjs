import assert from 'node:assert/strict'
import { spendByDay, barHeights, cycleFlow, nextCycleStart } from '../src/lib/finance/harian.js'
import { ringkas, ringkasRupiah } from '../src/lib/util/ringkas.js'
import { areaPath } from '../src/lib/finance/area.js'
import { monthChange } from '../src/lib/finance/networth.js'
import { cycleFor } from '../src/lib/finance/budget.js'

const at = (day) => new Date(`${day}T12:00:00`)
let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const tx = (kind, day, amount) => ({ kind, occurred_on: day, amount })

/* ---------- spendByDay ---------- */
check('spendByDay selalu mengembalikan n hari, terlama dulu, berakhir di hari terakhir', () => {
  const d = spendByDay([], at('2026-12-13'), 12)
  assert.equal(d.length, 12)
  assert.equal(d[0].date, '2026-12-02')
  assert.equal(d.at(-1).date, '2026-12-13')
  assert.ok(d.every((x) => x.total === 0))
})

check('spendByDay hanya menghitung pengeluaran; transfer dan pemasukan diabaikan', () => {
  const d = spendByDay([
    tx('pengeluaran', '2026-12-13', 50000),
    tx('pengeluaran', '2026-12-13', '25000'),
    tx('pemasukan', '2026-12-13', 9000000),
    tx('transfer', '2026-12-12', 400000),
  ], at('2026-12-13'))
  assert.equal(d.at(-1).total, 75000)
  assert.equal(d.at(-2).total, 0)
})

check('spendByDay mengabaikan transaksi di luar jendela dan menerima endDate teks', () => {
  const d = spendByDay([tx('pengeluaran', '2026-12-01', 1), tx('pengeluaran', '2026-12-14', 1)], '2026-12-13', 12)
  assert.ok(d.every((x) => x.total === 0))
  assert.equal(d.at(-1).date, '2026-12-13')
})

check('spendByDay melewati pergantian bulan dan tahun', () => {
  const d = spendByDay([tx('pengeluaran', '2026-12-30', 10)], at('2027-01-02'), 5)
  assert.deepEqual(d.map((x) => x.date), ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
  assert.equal(d[1].total, 10)
})

check('spendByDay: n tidak valid jatuh ke satu hari', () => {
  assert.equal(spendByDay([], at('2026-12-13'), 0).length, 1)
  assert.equal(spendByDay([], at('2026-12-13'), 'x').length, 1)
})

/* ---------- barHeights ---------- */
check('barHeights: terbesar = max, sebanding, minimum 4 px bila > 0, kosong 0', () => {
  const h = barHeights([{ total: 0 }, { total: 100 }, { total: 1 }, { total: 50 }], { max: 56, min: 4 })
  assert.deepEqual(h, [0, 56, 4, 28])
})

check('barHeights: semua nol tidak membagi dengan nol', () => {
  assert.deepEqual(barHeights([{ total: 0 }, { total: 0 }]), [0, 0])
  assert.deepEqual(barHeights([]), [])
})

/* ---------- cycleFlow & nextCycleStart ---------- */
const cyc = cycleFor(25, at('2026-12-13')) // 25 Nov - 24 Des
check('cycleFlow menjumlah masuk dan keluar dalam siklus saja', () => {
  const f = cycleFlow([
    tx('pemasukan', '2026-11-25', 8500000),
    tx('pengeluaran', '2026-12-01', 5260000),
    tx('pengeluaran', '2026-11-24', 999999),
    tx('pemasukan', '2026-12-25', 1),
    tx('transfer', '2026-12-05', 700000),
  ], cyc)
  assert.deepEqual(f, { masuk: 8500000, keluar: 5260000, sisa: 3240000 })
})

check('cycleFlow kosong = nol; sisa bisa negatif', () => {
  assert.deepEqual(cycleFlow([], cyc), { masuk: 0, keluar: 0, sisa: 0 })
  assert.equal(cycleFlow([tx('pengeluaran', '2026-12-01', 5)], cyc).sisa, -5)
})

check('nextCycleStart: sehari setelah siklus berakhir, dengan sisa hari', () => {
  const nx = nextCycleStart(cyc)
  assert.equal(nx.date, '2026-12-25')
  assert.equal(nx.daysLeft, 12)
  assert.match(nx.label, /25/)
  assert.equal(nextCycleStart(null), null)
})

check('nextCycleStart untuk bulan kalender jatuh ke tanggal 1 bulan berikutnya', () => {
  const nx = nextCycleStart(cycleFor(1, at('2026-12-13')))
  assert.equal(nx.date, '2027-01-01')
})

/* ---------- ringkas ---------- */
check('ringkas: jt, rb, M, dan tanpa satuan', () => {
  assert.deepEqual(ringkas(3240000), { text: '3,24', unit: 'jt', negative: false })
  assert.deepEqual(ringkas(1600000), { text: '1,6', unit: 'jt', negative: false })
  assert.deepEqual(ringkas(750000), { text: '750', unit: 'rb', negative: false })
  assert.deepEqual(ringkas(48730000), { text: '48,7', unit: 'jt', negative: false })
  assert.deepEqual(ringkas(125000000), { text: '125', unit: 'jt', negative: false })
  assert.deepEqual(ringkas(2500000000), { text: '2,5', unit: 'M', negative: false })
  assert.deepEqual(ringkas(850), { text: '850', unit: '', negative: false })
  assert.deepEqual(ringkas(0), { text: '0', unit: '', negative: false })
})

check('ringkas: pembulatan yang menyentuh 1.000 naik satuan', () => {
  assert.deepEqual(ringkas(999960), { text: '1', unit: 'jt', negative: false })
  assert.deepEqual(ringkas(999999999), { text: '1', unit: 'M', negative: false })
})

check('ringkas: negatif dan nilai tak valid', () => {
  assert.deepEqual(ringkas(-1200000), { text: '1,2', unit: 'jt', negative: true })
  assert.equal(ringkas(NaN).text, '0')
  assert.equal(ringkas(undefined).negative, false)
})

check('ringkasRupiah menulis Rp, tanda, angka, satuan', () => {
  assert.equal(ringkasRupiah(1600000), 'Rp\u00A01,6\u00A0jt')
  assert.equal(ringkasRupiah(-200000), 'Rp\u00A0-200\u00A0rb')
  assert.equal(ringkasRupiah(0), 'Rp\u00A00')
})

/* ---------- areaPath ---------- */
check('areaPath: kurang dari dua titik = null', () => {
  assert.equal(areaPath([]), null)
  assert.equal(areaPath([5]), null)
  assert.equal(areaPath([5, 'x']), null)
})

check('areaPath: garis mulai di kiri, titik akhir di kanan, area ditutup ke dasar', () => {
  const p = areaPath([10, 12, 11, 15, 20], { w: 320, h: 70, right: 8 })
  assert.ok(p.line.startsWith('M0 '))
  assert.equal(p.last.x, 312)
  assert.ok(p.area.endsWith('Z'))
  assert.ok(p.area.includes('L312 70'))
  assert.ok(p.last.y < 35, 'nilai tertinggi ada di bagian atas')
})

check('areaPath: monoton - tidak ada kontrol di luar rentang titik data', () => {
  const p = areaPath([1, 1, 1, 9, 9, 9], { w: 100, h: 60, top: 0, bottom: 0, right: 0 })
  const ys = [...p.line.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[2]))
  assert.ok(Math.min(...ys) >= -0.01 && Math.max(...ys) <= 60.01)
})

check('areaPath: deret datar digambar di tengah, bukan membagi dengan nol', () => {
  const p = areaPath([7, 7, 7], { w: 100, h: 70, top: 10, bottom: 6 })
  assert.equal(p.last.y, 37)
  assert.ok(!/NaN|Infinity/.test(p.line))
})

/* ---------- monthChange ---------- */
check('monthChange memakai snapshot terakhir sebelum tanggal 1 bulan ini', () => {
  const rows = [
    { day: '2026-11-29', val: 900 }, { day: '2026-11-30', val: 1000 },
    { day: '2026-12-05', val: 1050 }, { day: '2026-12-13', val: 1100 },
  ]
  const c = monthChange(rows, 1100, '2026-12-13')
  assert.equal(c.diff, 100)
  assert.equal(c.pct, 10)
  assert.equal(c.up, true)
})

check('monthChange tanpa data bulan lalu memakai titik paling awal bulan ini', () => {
  const rows = [{ day: '2026-12-02', val: 500 }, { day: '2026-12-13', val: 400 }]
  const c = monthChange(rows, 400, '2026-12-13')
  assert.equal(c.diff, -100)
  assert.equal(c.up, false)
})

check('monthChange: tanpa pembanding atau pembanding nol = null', () => {
  assert.equal(monthChange([], 100, '2026-12-13'), null)
  assert.equal(monthChange([{ day: '2026-12-13', val: 100 }], 100, '2026-12-13'), null)
  assert.equal(monthChange([{ day: '2026-11-30', val: 0 }], 100, '2026-12-13'), null)
  assert.equal(monthChange([{ day: '2026-11-30', val: 5 }], NaN, '2026-12-13'), null)
})

console.log(`\n${n} pemeriksaan lulus`)
