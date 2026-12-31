import assert from 'node:assert/strict'
import { rapikanIsi, ringkasNote, cariBarang, jumlahPcs, totalIsi, MAKS_BARANG } from '../src/lib/scan/isiStruk.js'

const isi = rapikanIsi([
  { name: '  Indomie   Goreng ', qty: 5, price: 3500, amount: 17500 },
  { name: 'Beras 5 kg', qty: 1, price: null, amount: 72000 },
  { name: '', qty: 1, amount: 1000 },
  { name: 'Rusak', amount: null },
])
assert.equal(isi.length, 2, 'baris kosong dan tanpa jumlah dibuang')
assert.deepEqual(isi[0], { nama: 'Indomie Goreng', qty: 5, harga: 3500, jumlah: 17500 })
assert.equal(isi[1].harga, null)
assert.equal(jumlahPcs(isi), 6)
assert.equal(totalIsi(isi), 89500)
assert.equal(rapikanIsi([]), null)
assert.equal(rapikanIsi(Array.from({ length: 200 }, (_, i) => ({ nama: `B${i}`, jumlah: 1 }))).length, MAKS_BARANG)

assert.equal(ringkasNote('Indomaret', isi), 'Indomaret · 2 barang')
assert.equal(ringkasNote('Indomaret', [{ name: 'Kopi', amount: 5000 }]), 'Indomaret · Kopi')
assert.equal(ringkasNote('', isi), '2 barang')
assert.equal(ringkasNote('Toko', []), 'Toko')

assert.equal(cariBarang(isi, 'indomie')?.nama, 'Indomie Goreng')
assert.equal(cariBarang(isi, 'goreng indo')?.nama, 'Indomie Goreng')
assert.equal(cariBarang(isi, 'sabun'), null)
assert.equal(cariBarang(null, 'indomie'), null)
console.log('OK - isi struk')
