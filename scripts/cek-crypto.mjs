/* Memeriksa semua simbol crypto di src/data/crypto.js langsung ke Yahoo Finance:
   `npm run kripto:cek`. Dijalankan dari komputer (Node, tanpa CORS), bukan dari browser.

   Yang dicek per koin: Yahoo menjawab, mata uangnya USD, dan ada minimal dua harga
   penutupan. Kurs USDIDR=X dicek juga karena semua harga rupiah bergantung padanya.
   Keluar dengan kode 1 bila ada yang gagal, supaya simbol yang berubah di Yahoo
   ketahuan sebelum pengguna melihat baris kosong. */
import CRYPTO from '../src/data/crypto.js'

const BASE = 'https://query1.finance.yahoo.com/v8/finance/chart/'
const headers = { 'User-Agent': 'Mozilla/5.0' }

async function probe(symbol) {
  try {
    const res = await fetch(`${BASE}${encodeURIComponent(symbol)}?range=5d&interval=1d`, { headers })
    if (!res.ok) return { ok: false, note: `HTTP ${res.status}` }
    const json = await res.json()
    const result = json?.chart?.result?.[0]
    if (!result) return { ok: false, note: json?.chart?.error?.description ?? 'tanpa hasil' }
    const closes = (result.indicators?.quote?.[0]?.close ?? []).filter((v) => v > 0)
    if (closes.length < 2) return { ok: false, note: `hanya ${closes.length} harga` }
    const currency = result.meta?.currency
    return { ok: true, price: closes[closes.length - 1], currency, note: currency === 'USD' ? '' : `mata uang ${currency}` }
  } catch (err) {
    return { ok: false, note: err.message }
  }
}

let bad = 0
const rows = [...CRYPTO.map(([id, name, symbol]) => [id, name, symbol, 'USD']), ['USDIDR', 'Kurs', 'USDIDR=X', 'IDR']]
for (const [id, name, symbol, want] of rows) {
  const r = await probe(symbol)
  const fine = r.ok && (!r.currency || r.currency === want || want === 'IDR')
  if (!fine) bad++
  console.log(`${fine ? 'ok   ' : 'GAGAL'} ${id.padEnd(7)} ${symbol.padEnd(16)} ${name.padEnd(18)} ${r.ok ? r.price : ''} ${r.note ?? ''}`.trimEnd())
  await new Promise((done) => setTimeout(done, 250))
}
console.log(bad ? `\n${bad} simbol bermasalah.` : '\nSemua simbol dijawab Yahoo.')
process.exit(bad ? 1 : 0)
