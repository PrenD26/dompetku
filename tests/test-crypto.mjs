/* Uji logika harga crypto tanpa browser/jaringan: `node tests/test-crypto.mjs`. */
import CRYPTO from '../src/data/crypto.js'
import {
  cryptoCoins, cryptoName, cryptoSymbol, hargaKripto, historyUrl, loadCoins, parseCoins, parseCryptoChart, searchCrypto, subscribeCoins,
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
  if (url.startsWith('/api/indodax/history?symbol=BTCIDR&')) return jsonRes(btcBody)
  if (url === '/api/indodax/pairs') return jsonRes(pairsBody)
  if (url === '/api/indodax/summaries') return jsonRes(summariesBody)
  return jsonRes([])
}

let fails = 0
const eq = (a, b, label) => {
  const ok = JSON.stringify(a) === JSON.stringify(b)
  if (!ok) { fails++; console.log(`FAIL ${label}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`) }
  else console.log(`ok   ${label}`)
}

/* Daftar: kode unik, huruf besar, pasangan Indodax berbentuk <KODE>IDR. */
eq(new Set(CRYPTO.map((c) => c[0])).size, CRYPTO.length, 'kode crypto unik')
eq(CRYPTO.every(([id, , pair]) => id === id.toUpperCase() && pair === `${id}IDR`), true, 'pasangan Indodax berbentuk KODEIDR')
eq(cryptoSymbol('btc'), 'BTCIDR', 'pasangan dicari tanpa peduli huruf besar')
eq(cryptoSymbol('XXX'), null, 'kode tak dikenal tidak punya pasangan')
eq(cryptoName('TON'), 'Toncoin', 'nama dari kode')

/* Alamat riwayat: dibulatkan per 10 menit, satu tahun ke belakang, tanpa kurs. */
const at = Date.UTC(2026, 11, 9, 3, 47, 21)
const to = Math.floor(at / 1000 / 600) * 600
eq(historyUrl('BTCIDR', at), `/api/indodax/history?symbol=BTCIDR&tf=1D&from=${to - 365 * 86400}&to=${to}`, 'alamat riwayat 1 tahun')
eq(historyUrl('BTCIDR', at), historyUrl('BTCIDR', at + 120000), 'alamat sama dalam satu jendela 10 menit')

/* Bentuk respons Indodax: larik candle, Time detik. Candle libur/rusak dilewati. */
const day = 86400
const t0 = 1794182400
const candle = (close, i, extra = {}) => ({ Time: t0 + i * day, Open: close, High: close, Low: close, Close: close, Volume: '1', ...extra })
eq(parseCryptoChart([candle(100, 0), candle(0, 1), candle(110, 2)]).rows.length, 2, 'candle tanpa harga dilewati')
eq(parseCryptoChart([candle(100, 0)]), null, 'satu titik tidak cukup')
eq(parseCryptoChart([candle('1.5e8', 0), candle('160000000', 1)]).rows.map((r) => r.close), [150000000, 160000000], 'harga berupa teks diterima')
eq(parseCryptoChart([candle(110, 2), candle(100, 0)]).rows.map((r) => r.close), [100, 110], 'diurutkan menurut tanggal')
eq(parseCryptoChart([candle(100, 0), candle(110, 1, { Time: (t0 + day) * 1000 })]).rows.length, 2, 'waktu milidetik dinormalkan')
eq(parseCryptoChart([candle(100, 0), candle(101, 1, { Time: t0 + 60 }), candle(102, 1)]).rows.length, 2, 'dua candle sehari jadi satu')
eq(parseCryptoChart({ s: 'ok', t: [t0, t0 + day], c: [100, 110] }).rows.length, 2, 'bentuk UDF diterima')
eq(parseCryptoChart({ s: 'no_data' }), null, 'UDF tanpa data ditolak')
eq(parseCryptoChart({ error: 'x' }), null, 'respons error ditolak')
eq(parseCryptoChart(null), null, 'null ditolak')
eq(parseCryptoChart([]), null, 'larik kosong ditolak')

/* Hasil parse cocok dengan perhitungan kuotasi bersama. */
const rp = parseCryptoChart([candle(1000000, 0), candle(1200000, 1), candle(1500000, 2)])
const q = quoteOf('crypto', rp)
eq([q.price, q.before, q.delta], [1500000, 1200000, 300000], 'kuotasi crypto dari dua titik terakhir')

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

/* Alur muat dengan jaringan tiruan. */
const btcBody = [candle(1000000000, 0), candle(1010000000, 1), candle(1020000000, 2)]

const first = await loadCrypto('btc')
eq(first.rows.length, 3, 'muat: tiga titik riwayat')
eq(first.rows[2].close, 1020000000, 'muat: harga langsung rupiah, tanpa kurs')
eq(calls.length, 1, 'muat: satu permintaan saja')
eq(calls[0].startsWith('/api/indodax/history?symbol=BTCIDR&tf=1D&from='), true, 'muat: memanggil proxy Indodax')
eq(cachedCrypto('BTC').rows.length, 3, 'hasil tersimpan di cache')

calls = []
await loadCrypto('BTC')
eq(calls, [], 'cache segar tidak memanggil jaringan')

calls = []
eq(await loadCrypto('ETH'), null, 'koin gagal (respons kosong) → null, bukan error')
eq(calls.length, 1, 'koin gagal: satu permintaan')
eq(await loadCrypto('XXX'), null, 'kode tak dikenal tidak memanggil jaringan')
eq(calls.length, 1, 'kode tak dikenal: tanpa permintaan baru')

/* Cache basi tetap dipakai saat jaringan mati. */
const saved = JSON.parse(store.get('avara:crypto:v2:BTC'))
store.set('avara:crypto:v2:BTC', JSON.stringify({ ...saved, at: Date.now() - 3600 * 1000 }))
down = true
const stale = await loadCrypto('BTC')
eq(stale?.rows.length, 3, 'jaringan mati: cache basi tetap tampil')
eq(await fetchCrypto('BTC').catch(() => 'gagal'), 'gagal', 'fetchCrypto melempar saat jaringan mati')
store.clear()
eq(await loadCrypto('BTC'), null, 'jaringan mati tanpa cache: null')

/* ---------- Daftar koin tidak dibatasi: semua pasangan rupiah Indodax ---------- */
down = false
store.clear()
const pair = (code, desc, base = 'idr') => ({ id: `${code.toLowerCase()}${base}`, base_currency: base, traded_currency: code.toLowerCase(), traded_currency_unit: code, description: desc })
const pairsBody = [
  pair('BTC', 'Bitcoin / Rupiah'), pair('ETH', 'Ethereum / Rupiah'), pair('DOGE', 'Dogecoin / Rupiah'),
  pair('GOLEM', 'Golem / Rupiah'), pair('MICIN', 'MICIN / Rupiah'), pair('BTC', 'Bitcoin / Tether', 'usdt'),
  pair('1INCH', '1inch / Rupiah'), pair('NOVOL', ''),
]
const summariesBody = { tickers: { btc_idr: { vol_idr: '9' }, golem_idr: { vol_idr: '500' }, micin_idr: { vol_idr: '5' }, '1inch_idr': { vol_idr: '1000' }, novol_idr: {}, btc_usdt: { vol_idr: '1' } } }

const coinsList = parseCoins(pairsBody, summariesBody)
eq(coinsList.map((c) => c[0]), ['BTC', 'ETH', 'DOGE', '1INCH', 'GOLEM', 'MICIN', 'NOVOL'], 'populer dulu, sisanya menurut volume, tanpa pasangan non-rupiah')
eq(coinsList.find((c) => c[0] === 'BTC'), ['BTC', 'Bitcoin', 'BTCIDR'], 'nama populer dari daftar bawaan')
eq(coinsList.find((c) => c[0] === 'GOLEM'), ['GOLEM', 'Golem', 'GOLEMIDR'], 'nama dari deskripsi, akhiran "/ Rupiah" dibuang')
eq(coinsList.find((c) => c[0] === 'NOVOL'), ['NOVOL', 'NOVOL', 'NOVOLIDR'], 'tanpa deskripsi: nama = kode')
eq(coinsList.some((c) => c[0] === 'XRP'), false, 'koin populer yang tak ada di Indodax dibuang')
eq(parseCoins([], { tickers: { abc_idr: { vol_idr: '1' } } }).map((c) => c[0]), ['ABC'], 'tanpa /api/pairs: dari ringkasan')
eq(parseCoins(null, null), null, 'tidak ada data: null (daftar lama dipertahankan)')
eq(parseCoins([{ id: 'x' }], {}), null, 'bukan pasangan rupiah: null')

let pinged = 0
const off = subscribeCoins(() => { pinged++ })
eq(cryptoSymbol('GOLEM'), null, 'sebelum daftar termuat: koin di luar populer belum dikenal')
calls = []
await loadCoins()
eq(calls.sort(), ['/api/indodax/pairs', '/api/indodax/summaries'], 'daftar: dua permintaan (pairs + summaries)')
eq(pinged, 1, 'pelanggan diberi tahu saat daftar baru masuk')
eq(cryptoSymbol('golem'), 'GOLEMIDR', 'koin micin kini dikenal')
eq(cryptoName('1INCH'), '1inch', 'nama koin baru')
eq(cryptoCoins().length, 7, 'daftar tidak lagi dibatasi 24')
eq(searchCrypto('golem')[0][0], 'GOLEM', 'koin baru bisa dicari')
eq(searchCrypto('xrp'), [], 'koin yang tak ada di Indodax tidak muncul')
eq(searchPasar('micin').crypto[0][0], 'MICIN', 'pencarian gabungan menemukan koin baru')
eq(JSON.parse(store.get('avara:crypto-list:v1')).list.length, 7, 'daftar tersimpan di cache')

calls = []
await loadCoins()
eq(calls, [], 'daftar segar tidak memanggil jaringan')
eq(pinged, 1, 'cache segar tidak memicu pembaruan')

/* Indodax mati: daftar yang ada dipertahankan. */
const savedList = JSON.parse(store.get('avara:crypto-list:v1'))
store.set('avara:crypto-list:v1', JSON.stringify({ ...savedList, at: Date.now() - 7 * 3600 * 1000 }))
down = true
eq((await loadCoins()).length, 7, 'Indodax mati: daftar lama tetap dipakai')
eq(pinged, 1, 'gagal memuat tidak memicu pembaruan')
off()

if (fails) { console.log(`\n${fails} gagal`); process.exit(1) }
console.log('\nSemua lulus')
