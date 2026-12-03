import assert from 'node:assert/strict'
import { describeSegments, segments, topMover, withChange } from '../src/lib/finance/kategori.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const row = (id, total, name = id) => ({ category_id: id, name, total })

check('segments kosong bila total 0', () => {
  assert.deepEqual(segments([], 0), [])
  assert.deepEqual(segments([row('a', 0)], 0), [])
})

check('<= 5 kategori: semua jadi potongan sendiri, tanpa Lainnya', () => {
  const rows = [row('a', 50), row('b', 30), row('c', 20)]
  const s = segments(rows, 100)
  assert.equal(s.length, 3)
  assert.ok(s.every((x) => !x.other))
  assert.deepEqual(s.map((x) => x.pct), [50, 30, 20])
})

check('> 5 kategori: 4 terbesar + Lainnya yang menampung sisanya', () => {
  const rows = [row('a', 40), row('b', 20), row('c', 15), row('d', 10), row('e', 8), row('f', 7)]
  const s = segments(rows, 100)
  assert.equal(s.length, 5)
  assert.equal(s[4].other, true)
  assert.equal(s[4].name, 'Lainnya')
  assert.equal(s[4].total, 15)
  assert.equal(s[4].count, 2)
  assert.equal(s.reduce((t, x) => t + x.total, 0), 100)
})

check('share dipakai untuk lebar dan jumlahnya 1', () => {
  const s = segments([row('a', 1), row('b', 2)], 3)
  assert.ok(Math.abs(s.reduce((t, x) => t + x.share, 0) - 1) < 1e-9)
})

check('describeSegments untuk pembaca layar', () => {
  assert.equal(describeSegments(segments([row('a', 75, 'Makan'), row('b', 25, 'Bensin')], 100)), 'Makan 75%, Bensin 25%')
})

check('bulan lalu kosong: tidak ada penanda sama sekali', () => {
  const r = withChange([row('a', 100)], {}, 0)
  assert.equal(r[0].change.type, null)
  assert.equal(topMover(r), null)
})

check('naik, turun, sama, baru', () => {
  const prev = { a: 100000, b: 100000, c: 100000 }
  const r = withChange(
    [row('a', 150000), row('b', 60000), row('c', 102000), row('d', 40000)],
    prev, 300000,
  )
  assert.deepEqual(r.map((x) => x.change.type), ['up', 'down', 'same', 'new'])
  assert.equal(r[0].change.pct, 50)
  assert.equal(r[1].change.pct, 40)
})

check('selisih tepat 5% dihitung berubah, 4% dianggap sama', () => {
  assert.equal(withChange([row('a', 105)], { a: 100 }, 100)[0].change.type, 'up')
  assert.equal(withChange([row('a', 104)], { a: 100 }, 100)[0].change.type, 'same')
})

check('kategori tanpa id dicocokkan lewat kunci kosong', () => {
  const r = withChange([row(null, 200, 'Tanpa kategori')], { '': 100 }, 100)
  assert.equal(r[0].change.type, 'up')
})

check('topMover memilih selisih rupiah terbesar, bukan persen', () => {
  const rows = withChange(
    [row('a', 20000), row('b', 1200000), row('c', 5000)],
    { a: 10000, b: 1000000, c: 5000 }, 1015000,
  )
  assert.equal(topMover(rows).category_id, 'b')
})

check('topMover mengabaikan kategori yang sama saja', () => {
  const rows = withChange([row('a', 100)], { a: 100 }, 100)
  assert.equal(topMover(rows), null)
})

console.log(`\n${n} pemeriksaan lulus`)
