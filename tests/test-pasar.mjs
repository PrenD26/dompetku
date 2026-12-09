/* Uji logika tab Pasar tanpa browser: `node tests/test-pasar.mjs`. */
import {
  EMAS_BENTUK, EMAS_LIST, POPULER, buyPreset, changeAt, extent, heldSets,
  parseIndeksChart, positionOf, quoteOf, searchPasar, valueOf,
} from '../src/lib/pasar/pasar.js'

let fails = 0
const eq = (a, b, label) => {
  const ok = JSON.stringify(a) === JSON.stringify(b)
  if (!ok) { fails++; console.log(`FAIL ${label}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`) }
  else console.log(`ok   ${label}`)
}

/* Bentuk asli respons Yahoo `^JKSE`: timestamp detik, close paralel, libur = null. */
const chart = (closes, extra = {}) => ({
  chart: {
    result: [{
      meta: { symbol: '^JKSE', ...extra.meta },
      timestamp: extra.timestamps ?? [1794215695, 1794302095, 1794388495],
      indicators: { quote: [{ close: closes }] },
    }],
  },
})

const ihsg = parseIndeksChart(chart([7000, null, 7140]))
eq(ihsg.rows.length, 2, 'hari dengan close null dilewati')
eq(ihsg.rows[1].close, 7140, 'titik terakhir = close terakhir')
eq(parseIndeksChart(chart([7000, 7100], { meta: { currency: 'USD' } })).rows.length, 2, 'indeks tidak ditolak karena mata uang')
eq(parseIndeksChart(chart([7000])), null, 'satu titik saja tidak cukup untuk grafik')
eq(parseIndeksChart({ chart: { result: null } }), null, 'respons error ditolak')
eq(parseIndeksChart(null), null, 'null ditolak')

const sameDay = parseIndeksChart(chart([7000, 7010, 7020], { timestamps: [1794215695, 1794216000, 1794302095] }))
eq(sameDay.rows.length, 2, 'dua baris di hari yang sama jadi satu titik')

/* Perubahan harian dari dua titik terakhir. */
const rows = [{ day: '2026-11-25', close: 100 }, { day: '2026-11-26', close: 110 }, { day: '2026-11-27', close: 99 }]
const q = quoteOf('saham', { rows })
eq([q.price, q.before, q.delta], [99, 110, -11], 'harga, pembanding, dan selisih harian')
eq(Math.round(q.pct * 100) / 100, -10, 'persen harian')
eq(quoteOf('saham', { rows: [] }), null, 'tanpa data tidak ada kuotasi')
eq(quoteOf('saham', { rows: [rows[0]] }).pct, 0, 'satu titik: perubahan 0, bukan NaN')

/* Emas memakai harga beli, bukan buyback. */
const gold = [{ day: '2026-11-26', buy: 2400000, sellback: 2300000 }, { day: '2026-11-27', buy: 2424000, sellback: 2310000 }]
eq(valueOf('emas', gold[1]), 2424000, 'nilai emas = harga beli')
eq(quoteOf('emas', { rows: gold }).sellback, 2310000, 'buyback ikut terbawa')
eq(Math.round(quoteOf('emas', { rows: gold }).pct * 100) / 100, 1, 'persen harian emas')

eq(changeAt('saham', rows, '2026-11-26').delta, 10, 'perubahan harian di titik yang di-scrub')
eq(changeAt('saham', rows, '2026-11-25').delta, 0, 'titik pertama tidak punya pembanding')
eq(changeAt('saham', rows, '1999-01-01').pct, 0, 'tanggal tak dikenal aman')
eq(extent('saham', rows), { high: 110, low: 99 }, 'tertinggi dan terendah')
eq(extent('saham', []), null, 'rentang kosong')

/* Pencarian gabungan. */
const s1 = searchPasar('bbca')
eq(s1.saham[0][0], 'BBCA', 'kode persis di urutan pertama')
eq(s1.emas, [], 'kode saham tidak memunculkan emas')
eq(searchPasar('antam').emas, ['Antam'], 'merek emas dicari dari nama')
eq(searchPasar('emas').emas.length, EMAS_LIST.length, 'kata "emas" menampilkan semua merek')
eq(searchPasar('ih').indeks, ['IHSG'], 'IHSG ditemukan dari awalan')
eq(searchPasar('bank').saham.length > 0, true, 'nama perusahaan dicari')
eq(searchPasar('  '), { indeks: [], emas: [], saham: [], crypto: [] }, 'kueri kosong tidak menampilkan apa pun')
eq(searchPasar('a', 3).saham.length <= 3, true, 'batas hasil dihormati')

/* Isian beli dari Pasar harus cocok dengan ubin di form. */
eq(buyPreset('saham', 'BBCA'), { type: 'saham', name: 'BBCA', label: 'BBCA' }, 'preset saham')
eq(buyPreset('emas', 'Antam'), { type: 'emas', subtype: 'batangan', provider: 'Antam', label: 'Emas Antam' }, 'preset emas batangan')
eq(buyPreset('emas', 'Treasury').subtype, 'digital', 'preset emas digital')
eq(buyPreset('indeks', 'IHSG'), null, 'indeks tidak bisa dibeli')
eq(EMAS_LIST.every((p) => EMAS_BENTUK[p]), true, 'semua merek emas punya bentuk')
eq(POPULER.length >= 8 && POPULER.every((c) => /^[A-Z0-9]{4}$/.test(c)), true, 'saham populer tersedia')

/* Posisi: gabungan baris yang cocok, perhiasan dan jenis lain tidak ikut. */
const h = (o) => ({ qty: 0, cost: 0, value: 0, jewelry: false, ...o })
const holdings = [
  h({ type: 'saham', name: 'bbca ', qty: 500, cost: 2500000, value: 2700000, venue: 'Ajaib' }),
  h({ type: 'saham', name: 'BBCA', qty: 100, cost: 480000, value: 540000, venue: 'IPOT' }),
  h({ type: 'saham', name: 'BBRI', qty: 100, cost: 400000, value: 410000 }),
  h({ type: 'emas', name: 'Emas Antam', provider: 'Antam', qty: 5, cost: 11000000, value: 12000000 }),
  h({ type: 'emas', name: 'Perhiasan emas', provider: 'Antam', jewelry: true, qty: 10, cost: 9000000, value: 9000000 }),
  h({ type: 'saham', name: 'BBCA', qty: 0, cost: 0, value: 0 }),
]
const p = positionOf('saham', 'BBCA', holdings)
eq([p.qty, p.cost, p.value, p.gain], [600, 2980000, 3240000, 260000], 'posisi saham menggabungkan dua sekuritas')
eq(p.lots, 6, 'lot dihitung dari lembar')
eq(p.main.venue, 'Ajaib', 'baris terbesar dipakai untuk Jual')
eq(positionOf('emas', 'Antam', holdings).qty, 5, 'perhiasan tidak dihitung sebagai posisi emas')
eq(positionOf('saham', 'GOTO', holdings), null, 'tanpa kepemilikan = null')
eq(positionOf('indeks', 'IHSG', holdings), null, 'indeks tidak punya posisi')
const held = heldSets(holdings)
eq([held.saham.has('BBCA'), held.saham.has('BBRI'), held.emas.has('Antam')], [true, true, true], 'penanda dipegang')
eq(held.saham.has('GOTO'), false, 'yang tidak dimiliki tidak ditandai')

if (fails > 0) {
  console.log(`\n${fails} pemeriksaan gagal`)
  process.exit(1)
}
console.log('semua pemeriksaan lolos')
