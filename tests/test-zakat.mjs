import assert from 'node:assert/strict'
import { nisabTahunan, nisabBulanan, zakatPenghasilan, zakatMal, hartaZakat, ringkasSedekah, infoHaul, NISAB_GRAM } from '../src/lib/finance/zakat.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const EMAS = 2000000

check('nisab: 85 gram emas, bulanan seperduabelas', () => {
  assert.equal(NISAB_GRAM, 85)
  assert.equal(nisabTahunan(EMAS), 170000000)
  assert.equal(nisabBulanan(EMAS), 14166667)
  assert.equal(nisabTahunan(0), 0)
})

check('zakat penghasilan: tepat di nisab wajib 2,5%, di bawahnya tidak', () => {
  const pas = zakatPenghasilan({ penghasilan: 14166667, hargaGram: EMAS })
  assert.equal(pas.wajib, true)
  assert.equal(pas.zakat, Math.round(14166667 * 0.025))
  const kurang = zakatPenghasilan({ penghasilan: 14166666, hargaGram: EMAS })
  assert.equal(kurang.wajib, false)
  assert.equal(kurang.zakat, 0)
  assert.equal(zakatPenghasilan({ penghasilan: 20000000, hargaGram: EMAS }).zakat, 500000)
})

check('tanpa harga emas: belum bisa menghitung (siap false), bukan wajib', () => {
  const r = zakatPenghasilan({ penghasilan: 99999999, hargaGram: 0 })
  assert.equal(r.siap, false)
  assert.equal(r.wajib, false)
  assert.equal(r.zakat, 0)
})

check('zakat mal: nisab tahunan, 2,5% dari seluruh harta bersih', () => {
  assert.equal(zakatMal({ harta: 169999999, hargaGram: EMAS }).wajib, false)
  const r = zakatMal({ harta: 200000000, hargaGram: EMAS })
  assert.equal(r.wajib, true)
  assert.equal(r.zakat, 5000000)
  assert.equal(zakatMal({ harta: -5, hargaGram: EMAS }).nilai, 0)
})

check('harta zakat: kas + investasi + piutang - hutang; aset fisik, perhiasan, piutang macet dan lunas tidak ikut', () => {
  const holdings = [
    { type: 'saham', qty: 10, value: 3000000 },
    { type: 'emas', subtype: 'batangan', qty: 5, value: 10000000 },
    { type: 'emas', subtype: 'perhiasan', qty: 20, value: 40000000 },
    { type: 'properti', qty: 1, value: 500000000 },
    { type: 'kendaraan', qty: 1, value: 80000000 },
    { type: 'saham', qty: 0, value: 999 },
  ]
  const debts = [
    { type: 'piutang', remaining: 1000000, status: 'open' },
    { type: 'piutang', remaining: 9000000, status: 'open', uncollectible: true },
    { type: 'piutang', remaining: 7000000, status: 'paid' },
    { type: 'hutang', remaining: 2500000, status: 'open' },
  ]
  const h = hartaZakat({ kas: 7000000, holdings, debts })
  assert.equal(h.investasi, 13000000)
  assert.equal(h.kas, 7000000)
  assert.equal(h.piutang, 1000000)
  assert.equal(h.hutang, 2500000)
  assert.equal(h.harta, 18500000)
})

check('harta tidak pernah negatif', () => {
  assert.equal(hartaZakat({ kas: 0, debts: [{ type: 'hutang', remaining: 5000000, status: 'open' }] }).harta, 0)
})

check('sedekah: dari nama kategori atau catatan, hanya pengeluaran di tahun itu', () => {
  const categories = [{ id: 'c1', name: 'Donasi' }, { id: 'c2', name: 'Makan' }, { id: 'c3', name: 'Lainnya' }]
  const tx = (kind, day, amount, category_id, note = '') => ({ kind, occurred_on: day, amount, category_id, note })
  const txs = [
    tx('pengeluaran', '2026-03-10', 100000, 'c1', 'Panti asuhan'),
    tx('pengeluaran', '2026-04-01', 250000, 'c3', 'Zakat fitrah'),
    tx('pengeluaran', '2026-05-05', 50000, 'c2', 'Makan siang'),
    tx('pengeluaran', '2026-06-05', 70000, 'c3', 'Amalia beli buku'),
    tx('pemasukan', '2026-06-06', 999999, 'c1', 'Donasi masuk'),
    tx('pengeluaran', '2025-12-31', 400000, 'c1', 'Tahun lalu'),
    tx('pengeluaran', '2026-04-20', 300000, 'c1', 'Zakat mal'),
  ]
  const r = ringkasSedekah(txs, categories, 2026)
  assert.equal(r.total, 650000)
  assert.equal(r.zakat, 550000)
  assert.equal(r.sedekah, 100000)
  assert.equal(r.jumlah, 3)
  assert.equal(r.perBulan[3], 550000)
  assert.equal(r.perBulan[2], 100000)
})

check('haul: setahun setelah harta mencapai nisab, lalu berulang tiap tahun', () => {
  assert.deepEqual(infoHaul('2026-01-10', '2026-12-31'), { tanggal: '2027-01-10', hari: 10 })
  assert.deepEqual(infoHaul('2026-12-31', '2026-12-31'), { tanggal: '2027-12-31', hari: 365 })
  assert.deepEqual(infoHaul('2024-06-01', '2026-12-31'), { tanggal: '2027-06-01', hari: 152 })
  assert.equal(infoHaul('2025-12-31', '2026-12-31').hari, 0)
})

check('haul: 29 Februari jadi 28 Februari di tahun biasa; input tak sah: null', () => {
  assert.equal(infoHaul('2024-02-29', '2024-03-01').tanggal, '2025-02-28')
  assert.equal(infoHaul('', '2026-12-31'), null)
  assert.equal(infoHaul('kemarin', '2026-12-31'), null)
  assert.equal(infoHaul('2026-01-10', 'x'), null)
})

console.log(`\nSemua ${n} pemeriksaan zakat lulus`)
