/* Riwayat harga barang (lib/finance/hargaBarang.js). Jalankan: `npm run test:harga` */
import assert from 'node:assert/strict'
import { arah, daftarBarang, gabungkan, pisahkan, tokoDari } from '../src/lib/finance/hargaBarang.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const tx = (id, day, toko, nama, harga, qty = 1) => ({
  id, kind: 'pengeluaran', occurred_on: day, note: `${toko} · ${nama}`, isi_struk: [{ nama, qty, harga, jumlah: harga * qty }],
})
const txs = [
  tx(2, '2026-12-28', 'Alfamart', 'BIMOLI MYK GRG 2L', 41000),
  tx(1, '2026-08-02', 'Indomaret', 'BIMOLI 2000ML', 36000, 2),
]

check('toko diambil dari keterangan struk', () => {
  assert.equal(tokoDari(txs[0]), 'Alfamart')
  assert.equal(tokoDari({ note: '3 barang' }), '')
  assert.equal(tokoDari({ note: 'Kopi', isi_struk: [{ nama: 'KOPI' }] }), '')
})

check('gabung nama menyatukan riwayat; pisahkan mengembalikannya', () => {
  const awal = daftarBarang(txs)
  assert.equal(awal.length, 2)
  assert.equal(arah(awal[0]), 'baru')
  const alias = gabungkan({}, awal, 'Minyak goreng 2L')
  const [b, ...sisa] = daftarBarang(txs, alias)
  assert.equal(sisa.length, 0)
  assert.equal(b.selisih, 5000)
  assert.equal(b.persen, 14)
  assert.deepEqual(b.toko.map((t) => t.toko), ['Indomaret', 'Alfamart'])
  assert.equal(daftarBarang(txs, pisahkan(alias, b)).length, 2)
})

check('baris kembar dihitung satu pembelian; pemasukan dan nominal nol diabaikan', () => {
  const dua = { ...tx(3, '2026-12-01', 'Toko', 'TELUR', 29000), isi_struk: [{ nama: 'TELUR', qty: 1, jumlah: 29000 }, { nama: 'Telur ', qty: 2, jumlah: 58000 }] }
  const [b] = daftarBarang([dua, { ...dua, id: 4, kind: 'pemasukan' }, tx(5, '2026-12-02', 'Toko', 'GRATIS', 0)])
  assert.equal(b.riwayat.length, 1)
  assert.equal(b.riwayat[0].qty, 3)
  assert.equal(b.akhir.harga, 29000)
})

console.log(`OK — ${n} pemeriksaan`)
