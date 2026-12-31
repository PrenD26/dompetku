import assert from 'node:assert/strict'
import { rekapPerjalanan, slidePerjalanan } from '../src/lib/finance/rekapPerjalanan.js'

const tx = (id, occurred_on, amount, note) => ({ id, kind: 'pengeluaran', occurred_on, amount, note })
const txs = [tx('a', '2026-12-10', 300000, 'Hotel'), tx('b', '2026-12-10', 100000, 'Makan'), tx('c', '2026-12-11', 50000, 'Tiket'),
  tx('d', '2026-12-12', 999, 'Tidak dicentang'), { id: 'e', kind: 'pemasukan', occurred_on: '2026-12-10', amount: 5 }]
const trip = {
  name: 'Liburan Malang', destination: 'Alun-alun Malang', start: '2026-12-10', end: '2026-12-12', budget: 400000,
  links: { a: { category: 'Penginapan', share: 150000 }, b: { category: 'Makanan', share: 100000 }, c: { category: 'Tiket', share: 50000 }, e: { category: 'Lainnya', share: 1 } },
}
const s = rekapPerjalanan(trip, txs)
assert.equal(s.total, 450000)
assert.equal(s.personal, 300000)
assert.equal(s.lama, 3)
assert.equal(s.rataHari, 150000)
assert.equal(s.totalTx, 3)
assert.equal(s.hariTermahal.amount, 400000)
assert.equal(s.hariTermahal.date, '2026-12-10')
assert.equal(s.hariTermahal.label, '10 Desember')
assert.equal(s.kategori[0].name, 'Penginapan')
assert.equal(s.kategori[0].pct, 67)
assert.equal(s.terbesar.catatan, 'Hotel')
assert.equal(s.selisih, -50000)
assert.equal(s.pakaiPct, 113)
assert.deepEqual(s.harian.map((h) => h.amount), [400000, 50000, 0])

const slides = slidePerjalanan(s)
assert.deepEqual(slides.map((x) => x.id), ['tbuka', 'tbiaya', 'tkategori', 'thari', 'tlebih', 'trekap'])
assert.equal(slides[4].title, 'Melewati budget')
assert.ok(!JSON.stringify(slidePerjalanan(s, { masked: true })).includes('450.000'))

/* Di bawah budget, tanpa budget, dan tanpa pengeluaran terhubung. */
assert.equal(slidePerjalanan(rekapPerjalanan({ ...trip, budget: 900000 }, txs)).find((x) => x.id === 'tbudget').title, 'Masih di bawah budget')
assert.ok(!slidePerjalanan(rekapPerjalanan({ ...trip, budget: 0 }, txs)).some((x) => /budget/i.test(x.id)))
const kosong = rekapPerjalanan({ ...trip, links: {} }, txs)
assert.equal(kosong.totalTx, 0)
assert.equal(slidePerjalanan(kosong).some((x) => x.id === 'thari'), false)
/* Satu hari dan perjalanan panjang (grafik harian hanya sampai 12 hari). */
assert.equal(rekapPerjalanan({ ...trip, start: '2026-12-10', end: '2026-12-10' }, txs).lama, 1)
assert.equal(rekapPerjalanan({ ...trip, start: '2026-12-01', end: '2026-12-20' }, txs).harian.length, 0)
console.log('test-rekap-perjalanan: lulus')
