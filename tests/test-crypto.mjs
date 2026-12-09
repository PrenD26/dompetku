/* Uji logika harga crypto tanpa browser/jaringan: `node tests/test-crypto.mjs`. */
import CRYPTO from '../src/data/crypto.js'
import {
  cryptoName, cryptoSymbol, hargaKripto, hargaUsd, parseCryptoChart, parseKursChart, searchCrypto, toRupiah,
} from '../src/lib/pasar/crypto.js'
import { cachedCrypto, fetchCrypto, loadCrypto } from '../src/lib/pasar/crypto.js'
import { quoteOf, searchPasar } from '../src/lib/pasar/pasar.js'

/* localStorage dan fetch tiruan untuk menguji alur muat → cache → cadangan basi. */
const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)) },
}
let calls = []
let down = false
const jsonRes = (body, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => body })
globalThis.fetch = async (url) => {
  calls.push(url)
  if (down) return jsonRes({}, false)
  if (url === '/api/fx/usdidr') return jsonRes(kursBody)
  if (url === '/api/quote/BTC-USD') return jsonRes(btcBody)
  return jsonRes({ chart: { result: null } })
}

let fails = 0
const eq = (a, b, label) => {
  const ok = JSON.stringify(a) === JSON.stringify(b)
  if (!ok) { fails++; console.log(`FAIL ${label}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`) }
  else console.log(`ok   ${label}`)
}

/* Daftar: kode unik, huruf besar, simbol berakhiran -USD. */
eq(new Set(CRYPTO.map((c) => c[0])).size, CRYPTO.length, 'kode crypto unik')
eq(CRYPTO.every(([id, , sym]) => id === id.toUpperCase() && /^[A-Z0-9]+-USD$/.test(sym)), true, 'simbol Yahoo berbentuk XXX-USD')
eq(cryptoSymbol('btc'), 'BTC-USD', 'simbol dicari tanpa peduli huruf besar')
eq(cryptoSymbol('XXX'), null, 'kode tak dikenal tidak punya simbol')
eq(cryptoName('TON'), 'Toncoin', 'nama dari kode')

/* Bentuk respons Yahoo: timestamp detik, close paralel, libur = null. Crypto: 00:00 UTC. */
const day = 86400
const t0 = 1794182400
const chart = (closes, meta = { currency: 'USD', symbol: 'BTC-USD' }, stamps) => ({
  chart: { result: [{ meta, timestamp: stamps ?? closes.map((_, i) => t0 + i * day), indicators: { quote: [{ close: closes }] } }] },
})
eq(parseCryptoChart(chart([100, null, 110])).rows.length, 2, 'close kosong dilewati')
eq(parseCryptoChart(chart([100])), null, 'satu titik tidak cukup')
eq(parseCryptoChart(chart([100, 110], { currency: 'IDR' })), null, 'bukan dolar ditolak')
eq(parseCryptoChart(chart([100, 110], {})).rows.length, 2, 'mata uang kosong diterima')
eq(parseCryptoChart({ chart: { result: null } }), null, 'respons error ditolak')
eq(parseCryptoChart(chart([100, 101, 102], undefined, [t0, t0 + 60, t0 + day])).rows.length, 2, 'dua titik sehari jadi satu')
eq(parseKursChart(chart([16000], { currency: 'IDR' })).rows.length, 1, 'kurs satu titik cukup')

/* Konversi: kurs hari itu, atau terakhir sebelumnya; sebelum kurs pertama pakai kurs pertama. */
const usd = [{ day: '2026-11-01', close: 100 }, { day: '2026-11-02', close: 200 }, { day: '2026-11-03', close: 300 }, { day: '2026-11-04', close: 400 }]
const kurs = [{ day: '2026-11-02', close: 16000 }, { day: '2026-11-04', close: 17000 }]
const idr = toRupiah(usd, kurs)
eq(idr.rows.map((r) => r.close), [1600000, 3200000, 4800000, 6800000], 'tiap hari memakai kurs yang berlaku')
eq([idr.usd, idr.kurs], [400, 17000], 'harga dolar dan kurs terakhir ikut terbawa')
eq(toRupiah(usd, []), null, 'tanpa kurs tidak ada rupiah')
eq(toRupiah([], kurs), null, 'tanpa harga tidak ada rupiah')

/* Hasil konversi cocok dengan perhitungan kuotasi bersama. */
const q = quoteOf('crypto', idr)
eq([q.price, q.before, q.delta], [6800000, 4800000, 2000000], 'kuotasi crypto dari dua titik terakhir')

/* Pencarian. */
eq(searchCrypto('btc')[0][0], 'BTC', 'kode persis di urutan pertama')
eq(searchCrypto('bit').map((r) => r[0]).slice(0, 2), ['BTC', 'BCH'], 'nama mengandung kata dicari')
eq(searchCrypto('ethereum').map((r) => r[0]), ['ETH', 'ETC'], 'nama Ethereum ditemukan')
eq(searchCrypto('crypto').length, 10, 'kata crypto menampilkan daftar (dibatasi)')
eq(searchCrypto('kripto', 99).length, CRYPTO.length, 'kata kripto menampilkan semua')
eq(searchCrypto('  '), [], 'kueri kosong tidak menampilkan apa pun')
eq(searchPasar('sol').crypto[0][0], 'SOL', 'pencarian gabungan memuat crypto')
eq(searchPasar('bbca').crypto, [], 'kode saham tidak memunculkan crypto')

/* Format harga. */
const plain = (s) => s.replace(/\u00A0/g, ' ')
eq(plain(hargaKripto(1054321000.4)), 'Rp 1.054.321.000', 'koin besar dibulatkan')
eq(plain(hargaKripto(2500.6)), 'Rp 2.501', 'ribuan dibulatkan')
eq(plain(hargaKripto(12.345)), 'Rp 12,35', 'di bawah seribu: dua desimal')
eq(plain(hargaKripto(0.16543)), 'Rp 0,165', 'koin murah tidak jadi Rp 0')
eq(plain(hargaKripto(0.000123)), 'Rp 0,000123', 'koin sangat murah tetap terbaca')
eq(plain(hargaKripto(NaN)), 'Rp —', 'angka rusak aman')
eq(plain(hargaUsd(64972.74)), 'US$ 64.972,74', 'harga dolar besar')
eq(plain(hargaUsd(0.0000093)), 'US$ 0,0000093', 'harga dolar sangat kecil')

/* Alur muat dengan jaringan tiruan. */
const btcBody = chart([60000, 61000, 62000], { currency: 'USD', symbol: 'BTC-USD' })
const kursBody = chart([16000, 16100, 16200], { currency: 'IDR', symbol: 'USDIDR=X' })

const first = await loadCrypto('btc')
eq(first.rows.length, 3, 'muat: tiga titik riwayat')
eq([first.usd, first.kurs, first.rows[2].close], [62000, 16200, 62000 * 16200], 'muat: rupiah = dolar × kurs hari itu')
eq(calls.sort(), ['/api/fx/usdidr', '/api/quote/BTC-USD'], 'muat: satu permintaan koin + satu kurs')
eq(cachedCrypto('BTC').rows.length, 3, 'hasil tersimpan di cache')

calls = []
await loadCrypto('BTC')
eq(calls, [], 'cache segar tidak memanggil jaringan')

/* Koin kedua memakai kurs yang sudah ada di cache. */
calls = []
eq(await loadCrypto('ETH'), null, 'koin gagal (respons kosong) → null, bukan error')
eq(calls, ['/api/quote/ETH-USD'], 'kurs dibaca dari cache, tidak diminta lagi')
eq(await loadCrypto('XXX'), null, 'kode tak dikenal tidak memanggil jaringan')

/* Cache basi tetap dipakai saat jaringan mati. */
const saved = JSON.parse(store.get('avara:crypto:v1:BTC'))
store.set('avara:crypto:v1:BTC', JSON.stringify({ ...saved, at: Date.now() - 3600 * 1000 }))
down = true
const stale = await loadCrypto('BTC')
eq(stale?.rows.length, 3, 'jaringan mati: cache basi tetap tampil')
eq(await fetchCrypto('BTC').catch(() => 'gagal'), 'gagal', 'fetchCrypto melempar saat jaringan mati')
store.clear()
eq(await loadCrypto('BTC'), null, 'jaringan mati tanpa cache: null')

if (fails) { console.log(`\n${fails} gagal`); process.exit(1) }
console.log('\nSemua lulus')
