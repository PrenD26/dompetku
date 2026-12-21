/* Tanda "Cek harga": harga otomatis yang beku kini ikut ditandai.
   Jalankan: `node tests/test-investasi-harga.mjs` */
import assert from 'node:assert/strict'
import { priceStale, STALE_DAYS, AUTO_STALE_DAYS } from '../src/lib/finance/investasi.js'

let n = 0
const eq = (a, b, msg) => { assert.equal(a, b, msg); n += 1 }
const h = (price_source, extra = {}) => ({ price_source, ...extra })

eq(priceStale(h('manual'), STALE_DAYS), false, 'manual tepat 30 hari belum basi')
eq(priceStale(h('manual'), STALE_DAYS + 1), true, 'manual 31 hari basi')
eq(priceStale(h('transaksi'), 31), true, 'harga dari transaksi ikut aturan 30 hari')
eq(priceStale(h('auto'), AUTO_STALE_DAYS), false, 'otomatis 10 hari (libur panjang) belum basi')
eq(priceStale(h('auto'), AUTO_STALE_DAYS + 1), true, 'otomatis 11 hari = sumber mungkin mati')
eq(priceStale(h('auto'), 3), false, 'otomatis baru')
eq(priceStale(h('manual', { jewelry: true }), 400), false, 'perhiasan tidak punya harga pasar')
eq(priceStale(h('manual', { dep: { matured: false } }), 400), false, 'deposito dihitung dari bunga, bukan harga')
eq(priceStale(h('auto'), NaN), false, 'tanggal kosong tidak dianggap basi')

console.log(`OK: ${n} pemeriksaan`)
