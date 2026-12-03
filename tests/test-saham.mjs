/* Uji pembaca harga saham + daftar emiten tanpa browser: `node tests/test-saham.mjs`. */
import { SAHAM_LIST, parseSahamChart, sahamName, searchSaham } from '../src/lib/pasar/saham.js'

let fails = 0
const eq = (a, b, label) => {
  const ok = JSON.stringify(a) === JSON.stringify(b)
  if (!ok) { fails++; console.log(`FAIL ${label}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`) }
  else console.log(`ok   ${label}`)
}

/* Bentuk asli respons Yahoo `v8/finance/chart/BBCA.JK`: timestamp detik dan
   close paralel; hari libur diwakili `null`. */
const chart = (closes, extra = {}) => ({
  chart: {
    result: [{
      meta: {
        currency: 'IDR',
        symbol: 'BBCA.JK',
        regularMarketPrice: 5325,
        previousClose: 8675,
        ...extra.meta,
      },
      timestamp: extra.timestamps ?? [1794215695, 1794302095, 1794388495],
      indicators: { quote: [{ close: closes }] },
    }],
  },
})

const NORMAL = chart([5100, null, 5325])
const parsed = parseSahamChart(NORMAL)
eq(parsed.code, 'BBCA', 'kode dari meta.symbol tanpa akhiran .JK')
eq(parsed.price, 5325, 'harga dari meta.regularMarketPrice')
eq(parsed.rows.length, 2, 'hari dengan close null dilewati')
eq(parsed.rows[parsed.rows.length - 1].close, 5325, 'titik terakhir = close terakhir')
eq(parsed.rows.every((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.day)), true, 'tanggal berformat YYYY-MM-DD')

/* Kalau harga pasar tidak ada, pakai penutupan terakhir — bukan previousClose
   yang bisa meleset karena aksi korporasi. */
const noMeta = parseSahamChart(chart([5000, 5250], { meta: { regularMarketPrice: null, previousClose: 8675 } }))
eq(noMeta.price, 5250, 'tanpa regularMarketPrice memakai close terakhir')
eq(noMeta.price === 8675, false, 'previousClose tidak dipakai')

/* Beberapa baris di hari bursa yang sama: yang terakhir menang. */
const sameDay = parseSahamChart(chart([5000, 5050, 5100], { timestamps: [1794215695, 1794216000, 1794217000] }))
eq(sameDay.rows.length, 1, 'satu hari = satu titik')
eq(sameDay.rows[0].close, 5100, 'nilai terakhir di hari yang sama dipakai')

eq(parseSahamChart(chart([100], { meta: { currency: 'USD' } })), null, 'mata uang selain IDR ditolak')
eq(parseSahamChart({ chart: { result: null, error: { code: 'Not Found' } } }), null, 'respons error ditolak')
eq(parseSahamChart({}), null, 'objek kosong ditolak')
eq(parseSahamChart(null), null, 'null ditolak')
eq(parseSahamChart(chart([])), null, 'tanpa titik sama sekali ditolak')

/* Pencarian: kode persis dulu, lalu awalan kode, lalu nama perusahaan. */
eq(searchSaham('bbca')[0][0], 'BBCA', 'kode persis jadi hasil pertama (huruf kecil aman)')
eq(searchSaham('BBC')[0][0], 'BBCA', 'awalan kode cocok')
eq(searchSaham('bank central')[0][0], 'BBCA', 'nama perusahaan bisa dicari')
eq(searchSaham('') .length, 0, 'kueri kosong tidak menampilkan apa pun')
eq(searchSaham('zzzz').length, 0, 'kode tak dikenal tidak mengarang hasil')
eq(searchSaham('a', 3).length <= 3, true, 'batas hasil dihormati')
eq(sahamName('bbca').length > 0, true, 'nama emiten tersedia dari kode')

/* Daftar emiten: penjaga supaya refresh Yahoo yang gagal tidak diam-diam
   mengecilkan pilihan di form. */
eq(SAHAM_LIST.length >= 700, true, `daftar emiten cukup banyak (${SAHAM_LIST.length})`)
eq(new Set(SAHAM_LIST.map(([c]) => c)).size, SAHAM_LIST.length, 'kode emiten unik')
eq(SAHAM_LIST.every(([c, n]) => /^[A-Z0-9]{4}$/.test(c) && n.trim().length > 0), true, 'kode 4 karakter dan nama terisi')
for (const code of ['BBCA', 'BBRI', 'TLKM', 'BREN', 'AMMN', 'CUAN', 'PANI']) {
  eq(SAHAM_LIST.some(([c]) => c === code), true, `${code} ada di daftar`)
}

if (fails > 0) {
  console.log(`\n${fails} pemeriksaan gagal`)
  process.exit(1)
}
console.log('semua pemeriksaan lolos')
