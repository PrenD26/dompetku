import assert from 'node:assert/strict'
import { proyeksi, tabunganPerlu, tonggak, tumbuhBulanan } from '../src/lib/finance/proyeksi.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const dekat = (a, b, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`)

check('tanpa imbal dan inflasi: hanya jumlah setoran', () => {
  const r = proyeksi({ awal: 5000000, bulanan: 1000000, imbal: 0, inflasi: 0, tahun: 10 })
  assert.equal(r.akhir.nominal, 125000000)
  assert.equal(r.akhir.riil, 125000000)
  assert.equal(r.akhir.hasil, 0)
  assert.equal(r.baris.length, 10)
  assert.equal(r.akhir.tahun, 10)
})

check('imbal 12% efektif: cocok dengan rumus anuitas', () => {
  const r = proyeksi({ bulanan: 1000000, imbal: 12, tahun: 10 })
  const m = tumbuhBulanan(12)
  dekat(r.akhir.nominal, 1000000 * ((Math.pow(1 + m, 120) - 1) / m), 1)
  assert.equal(r.akhir.setoran, 120000000)
  assert.equal(r.akhir.hasil, r.akhir.nominal - 120000000)
})

check('imbal 12% setahun menumbuhkan modal awal tepat 12%', () => {
  const r = proyeksi({ awal: 1000000, imbal: 12, tahun: 1 })
  dekat(r.akhir.nominal, 1120000, 1)
})

check('inflasi memperkecil nilai riil: 5% selama 10 tahun', () => {
  const r = proyeksi({ bulanan: 1000000, imbal: 0, inflasi: 5, tahun: 10 })
  dekat(r.akhir.riil, 120000000 / Math.pow(1.05, 10), 1)
  assert.ok(r.akhir.riil < r.akhir.nominal)
})

check('target: setoran hasilnya benar-benar mencapai target yang disesuaikan inflasi', () => {
  const asumsi = { target: 500000000, awal: 20000000, imbal: 7, inflasi: 4, tahun: 15 }
  const p = tabunganPerlu(asumsi)
  assert.equal(p.tercapai, false)
  assert.ok(p.bulanan > 0)
  assert.equal(p.targetNominal, Math.round(500000000 * Math.pow(1.04, 15)))
  const hasil = proyeksi({ awal: 20000000, bulanan: p.bulanan, imbal: 7, inflasi: 4, tahun: 15 })
  assert.ok(hasil.akhir.nominal >= p.targetNominal, 'setoran harus cukup')
  assert.ok(hasil.akhir.nominal - p.targetNominal < p.bulanan, 'tidak berlebihan lebih dari satu setoran')
  /* Nilai riil hasilnya kira-kira sama dengan target dalam uang hari ini. */
  assert.ok(hasil.akhir.riil >= 500000000 - 1)
})

check('target tanpa penyesuaian inflasi lebih kecil dari yang disesuaikan', () => {
  const a = tabunganPerlu({ target: 100000000, imbal: 5, inflasi: 5, tahun: 10, sesuaiInflasi: false })
  const b = tabunganPerlu({ target: 100000000, imbal: 5, inflasi: 5, tahun: 10, sesuaiInflasi: true })
  assert.ok(a.bulanan < b.bulanan)
  assert.equal(a.targetNominal, 100000000)
})

check('tanpa imbal: setoran = kekurangan dibagi jumlah bulan (dibulatkan ke atas)', () => {
  const p = tabunganPerlu({ target: 12000000, awal: 0, imbal: 0, inflasi: 0, tahun: 1 })
  assert.equal(p.bulanan, 1000000)
  assert.equal(tabunganPerlu({ target: 10000000, awal: 0, imbal: 0, tahun: 3 }).bulanan, Math.ceil(10000000 / 36))
})

check('modal awal sudah cukup: tercapai tanpa setoran', () => {
  const p = tabunganPerlu({ target: 10000000, awal: 20000000, imbal: 0, inflasi: 0, tahun: 5 })
  assert.equal(p.tercapai, true)
  assert.equal(p.bulanan, 0)
})

check('masukan aneh tidak merusak: negatif, teks, tahun di luar batas', () => {
  const r = proyeksi({ awal: -5, bulanan: 'x', imbal: 'abc', inflasi: null, tahun: 999 })
  assert.equal(r.baris.length, 50)
  assert.equal(r.akhir.nominal, 0)
  assert.equal(proyeksi({ tahun: 0 }).baris.length, 0)
  assert.equal(proyeksi({ tahun: 0 }).akhir.nominal, 0)
  assert.ok(Number.isFinite(tabunganPerlu({ target: 1000, tahun: 0 }).bulanan))
})

check('tahun pecahan menutup daftar dengan baris terakhir', () => {
  const r = proyeksi({ bulanan: 100, tahun: 2.5 })
  assert.equal(r.baris.length, 3)
  assert.equal(r.akhir.tahun, 2.5)
  assert.equal(r.akhir.nominal, 3000)
})

check('tonggak: paling banyak 6 baris, yang terakhir selalu ikut', () => {
  const baris = proyeksi({ bulanan: 1000, tahun: 30 }).baris
  const t = tonggak(baris, 6)
  assert.equal(t.length, 6)
  assert.equal(t[5], baris[29])
  assert.deepEqual(tonggak(baris.slice(0, 4), 6), baris.slice(0, 4))
})

console.log(`\nSemua ${n} pemeriksaan proyeksi lulus`)
