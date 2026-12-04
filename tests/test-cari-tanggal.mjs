/* Uji pemahaman tanggal di kolom Cari: `node tests/test-cari-tanggal.mjs`.

   Yang dijaga: frasa tanggal dibaca ARTINYA (bukan dicocokkan sebagai kata mentah), kata sisanya
   tetap jadi kata kunci, dan kata biasa yang kebetulan mirip frasa tanggal tidak ikut terambil. */
import assert from 'node:assert/strict'
import { cleanSearchSpeech, parseDateQuery } from '../src/lib/finance/cariTanggal.js'

const TODAY = '2026-12-04' // Jumat
let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const P = (q) => parseDateQuery(q, TODAY)
const hit = (q, ymd) => !!P(q).test?.(ymd)

check('tanggal saja: tanggal itu di bulan/tahun apa pun, kata "tanggal" tidak jadi kata kunci', () => {
  const r = P('tanggal 12')
  assert.deepEqual(r.tokens, [])
  assert.deepEqual(r.date, { d: 12 })
  assert.ok(hit('tanggal 12', '2026-12-12') && hit('tanggal 12', '2025-03-12'))
  assert.ok(!hit('tanggal 12', '2026-12-02') && !hit('tanggal 12', '2026-12-21'))
  assert.deepEqual(P('tgl 5').date, { d: 5 })
})

check('tanggal + bulan (+ tahun)', () => {
  assert.ok(hit('tanggal 12 desember', '2026-12-12') && hit('tanggal 12 desember', '2025-12-12'))
  assert.ok(!hit('tanggal 12 desember', '2026-11-12'))
  assert.ok(hit('12 desember 2025', '2025-12-12') && !hit('12 desember 2025', '2026-12-12'))
  assert.ok(hit('tgl 5 des', '2026-12-05'))
  assert.ok(hit('tanggal 3 bulan 11', '2026-11-03'))
})

check('angka yang diucapkan ("dua belas") dan huruf besar/tanda baca', () => {
  assert.ok(hit('tanggal dua belas', '2026-12-12'))
  assert.ok(hit('tanggal dua puluh satu oktober', '2026-10-21'))
  assert.ok(hit('tanggal tiga puluh', '2026-11-30'))
  assert.ok(hit('Tanggal 12 Desember.', '2026-12-12'))
})

check('kata sisa tetap jadi kata kunci', () => {
  const r = P('kopi tanggal 12')
  assert.deepEqual(r.tokens, ['kopi'])
  assert.deepEqual(P('gaji tahun lalu').tokens, ['gaji'])
  assert.deepEqual(P('tanggal 12 rp 50000').tokens, ['50000'])
})

check('relatif: hari ini, kemarin, minggu, bulan, tahun', () => {
  assert.ok(hit('hari ini', '2026-12-04') && !hit('hari ini', '2026-12-03'))
  assert.ok(hit('kemarin', '2026-12-03'))
  assert.ok(hit('kemarin lusa', '2026-12-02') && !hit('kemarin lusa', '2026-12-03'))
  assert.ok(hit('bulan ini', '2026-12-31') && !hit('bulan ini', '2026-11-30'))
  assert.ok(hit('bulan lalu', '2026-11-15') && !hit('bulan lalu', '2026-12-01'))
  assert.ok(hit('tahun ini', '2026-01-01') && hit('tahun lalu', '2025-06-06'))
  assert.ok(hit('minggu ini', '2026-11-30') && hit('minggu ini', '2026-12-06') && !hit('minggu ini', '2026-11-29'))
  assert.ok(hit('minggu lalu', '2026-11-23') && hit('minggu lalu', '2026-11-29') && !hit('minggu lalu', '2026-11-30'))
})

check('bulan lalu di bulan Januari mundur ke Desember tahun lalu', () => {
  const r = parseDateQuery('bulan lalu', '2027-01-10')
  assert.deepEqual(r.date, { y: 2026, m: 12 })
})

check('bulan/tahun/format angka', () => {
  assert.ok(hit('bulan desember', '2025-12-01') && !hit('bulan desember', '2025-11-30'))
  assert.ok(hit('bulan november 2026', '2026-11-09') && !hit('bulan november 2026', '2025-11-09'))
  assert.ok(hit('tahun 2025', '2025-02-02') && !hit('tahun 2025', '2026-02-02'))
  assert.ok(hit('12/11/2026', '2026-11-12') && hit('12-11-26', '2026-11-12'))
  assert.ok(hit('2026-12-12', '2026-12-12') && hit('2026-12', '2026-12-31'))
  assert.ok(hit('12/11', '2025-11-12'))
})

check('bukan tanggal: dibiarkan sebagai kata kunci', () => {
  for (const q of ['mie ayam', '50000', 'mei', 'tanggal', 'oktober 2026', 'tanggal 40', '29 februari 2027', '99/99', 'bensin 20000']) {
    assert.equal(P(q).test, null, q)
  }
  assert.deepEqual(P('mie ayam').tokens, ['mie', 'ayam'])
  assert.deepEqual(P('50000').tokens, ['50000'])
})

check('tanpa tanggal hari ini yang valid: tidak menebak', () => {
  assert.equal(parseDateQuery('kemarin', '').test, null)
})

check('tanggal 29 Februari hanya di tahun kabisat bila tahunnya disebut', () => {
  assert.ok(hit('29 februari', '2028-02-29'))
})

check('cleanSearchSpeech: buang kata perintah di awal, bukan isi', () => {
  assert.equal(cleanSearchSpeech('cari transaksi tanggal 12'), 'tanggal 12')
  assert.equal(cleanSearchSpeech('Tolong carikan transaksi pada tanggal 12 Desember.'), 'tanggal 12 Desember.')
  assert.equal(cleanSearchSpeech('tampilkan transaksi bulan lalu dong'), 'bulan lalu')
  assert.equal(cleanSearchSpeech('cari BBCA'), 'BBCA')
  assert.equal(cleanSearchSpeech('cari transaksi'), '')
  assert.equal(cleanSearchSpeech('makan siang'), 'makan siang')
  assert.equal(cleanSearchSpeech('kopi untuk transaksi'), 'kopi')
  assert.equal(cleanSearchSpeech('apa ada transaksi hari ini'), 'hari ini')
  assert.equal(cleanSearchSpeech('ada transaksi kemarin nggak'), 'kemarin')
  assert.equal(cleanSearchSpeech('hari ini ada transaksi apa saja'), 'hari ini')
  assert.equal(cleanSearchSpeech('transaksi di bulan lalu'), 'bulan lalu')
})

console.log(`\n${n} kelompok lolos`)
