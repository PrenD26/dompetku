import assert from 'node:assert/strict'
import { bagiBarang, bagiRata } from '../src/lib/finance/patungan.js'

assert.deepEqual(bagiRata(100000, 2), { saya: 33334, teman: [33333, 33333] })
/* Barang 1 berdua, barang 2 untuk teman; pajak 10% ikut sebanding. */
assert.deepEqual(bagiBarang(110000, [{ jumlah: 60000 }, { jumlah: 40000 }], [[0, 1], [1]], 1), { saya: 33000, teman: [77000] })
/* Barang tanpa pilihan = tanggungan saya. */
assert.deepEqual(bagiBarang(50000, [{ jumlah: 50000 }], [], 1), { saya: 50000, teman: [0] })
console.log('patungan: lulus')
