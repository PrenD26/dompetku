/* Uji batas nominal di kolom Cari: `node tests/test-cari-nominal.mjs`. */
import assert from 'node:assert/strict'
import { parseAmountRange } from '../src/lib/finance/cariNominal.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const R = (q) => parseAmountRange(q.toLowerCase().split(/\s+/).filter(Boolean))

check('di atas / lebih dari: lebih besar (tidak termasuk batasnya)', () => {
  for (const q of ['di atas 1000000', 'lebih dari 1jt', 'lebih dari 1 juta', '> 1.000.000', 'diatas 1000']) {
    const r = R(q)
    assert.ok(r.test, q)
  }
  const r = R('di atas 1 juta')
  assert.ok(r.test(1000001) && !r.test(1000000) && !r.test(500000))
  assert.deepEqual(r.tokens, [])
})

check('kurang dari / di bawah: lebih kecil', () => {
  const r = R('kurang dari 50rb')
  assert.ok(r.test(49999) && !r.test(50000) && !r.test(75000))
  assert.ok(R('di bawah 50 ribu').test(1000) && R('< 50000').test(1000))
})

check('minimal / maksimal: batas ikut dihitung', () => {
  assert.ok(R('minimal 500rb').test(500000) && !R('minimal 500rb').test(499999))
  assert.ok(R('maksimal 1,5 juta').test(1500000) && !R('maksimal 1,5 juta').test(1500001))
  assert.ok(R('>= 100').test(100) && R('<= 100').test(100))
})

check('antara A sampai/dan B (urutan bebas)', () => {
  const r = R('antara 100000 sampai 1000000')
  assert.ok(r.test(100000) && r.test(1000000) && r.test(500000) && !r.test(99999) && !r.test(1000001))
  assert.ok(R('antara 1 juta dan 100 ribu').test(500000))
})

check('kata lain di sekitarnya tetap jadi kata kunci', () => {
  assert.deepEqual(R('pengeluaran di atas 1000000 bulan lalu').tokens, ['pengeluaran', 'bulan', 'lalu'])
  assert.deepEqual(R('kopi kurang dari 50000').tokens, ['kopi'])
})

check('bukan batas nominal: dibiarkan', () => {
  for (const q of ['di atas', 'di atas meja', 'lebih dari', 'kurang dari banyak', 'antara 1000', 'minimal', 'kopi 50000', '50000']) {
    const r = R(q)
    assert.equal(r.test, null, q)
    assert.deepEqual(r.tokens, q.split(' '), q)
  }
})

console.log(`\n${n} kelompok lolos`)
