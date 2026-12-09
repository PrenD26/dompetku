/* Memeriksa koin populer di src/data/crypto.js langsung ke Indodax:
   `npm run kripto:cek`. Dijalankan dari komputer (Node, tanpa CORS), bukan dari browser.
   Daftar itu bukan batas (aplikasi memuat semua pasangan rupiah sendiri); yang gagal di sini
   hanya disaring dari bagian populer, jadi skrip ini cukup untuk merawat urutan dan nama.
   Di akhir dicetak juga jumlah seluruh pasangan rupiah yang akan tampil di aplikasi.

   Yang dicek: (1) pasangan terdaftar di `/api/pairs`, lalu per koin (2) riwayat harian
   `/tradingview/history_v2` menjawab dan punya minimal dua harga penutupan, dengan candle
   terakhir tidak lebih tua dari 7 hari (koin yang sudah tidak diperdagangkan).
   Keluar dengan kode 1 bila ada yang gagal, supaya koin yang dihapus dari Indodax
   ketahuan sebelum pengguna melihat baris kosong. */
import CRYPTO from '../src/data/crypto.js'
import { parseCryptoChart, historyUrl } from '../src/lib/pasar/crypto.js'

const BASE = 'https://indodax.com'
const headers = { 'User-Agent': 'Mozilla/5.0' }

async function listed() {
  try {
    const res = await fetch(`${BASE}/api/pairs`, { headers })
    if (!res.ok) return null
    const list = await res.json()
    return new Set(list.map((p) => String(p.id ?? p.ticker_id ?? '').replace('_', '').toUpperCase()))
  } catch {
    return null
  }
}

async function probe(pair) {
  try {
    /* Alamat yang sama dengan yang dipakai aplikasi, hanya awalannya diganti ke Indodax langsung. */
    const url = historyUrl(pair).replace('/api/indodax/history', `${BASE}/tradingview/history_v2`)
    const res = await fetch(url, { headers })
    if (!res.ok) return { ok: false, note: `HTTP ${res.status}` }
    const data = parseCryptoChart(await res.json())
    if (!data) return { ok: false, note: 'kurang dari dua harga' }
    const last = data.rows[data.rows.length - 1]
    const ageDays = (Date.now() - Date.parse(`${last.day}T00:00:00+07:00`)) / 86400000
    if (ageDays > 7) return { ok: false, price: last.close, note: `candle terakhir ${last.day} (basi)` }
    return { ok: true, price: last.close, note: '' }
  } catch (err) {
    return { ok: false, note: err.message }
  }
}

let bad = 0
const pairs = await listed()
if (!pairs) console.log('(daftar /api/pairs tidak terbaca, pemeriksaan pendaftaran dilewati)\n')
for (const [id, name, pair] of CRYPTO) {
  if (pairs && !pairs.has(pair)) {
    bad++
    console.log(`GAGAL ${id.padEnd(7)} ${pair.padEnd(10)} ${name.padEnd(18)} tidak terdaftar di Indodax`)
    continue
  }
  const r = await probe(pair)
  if (!r.ok) bad++
  console.log(`${r.ok ? 'ok   ' : 'GAGAL'} ${id.padEnd(7)} ${pair.padEnd(10)} ${name.padEnd(18)} ${r.price ?? ''} ${r.note}`.trimEnd())
  await new Promise((done) => setTimeout(done, 400)) // batas publik Indodax 180 permintaan/menit
}
if (pairs) {
  const rupiah = [...pairs].filter((id) => id.endsWith('IDR')).length
  console.log(`\nTotal pasangan rupiah di Indodax: ${rupiah} (semuanya tampil di aplikasi).`)
}
console.log(bad ? `\n${bad} koin populer bermasalah (otomatis disaring dari daftar).` : '\nSemua koin populer dijawab Indodax.')
process.exit(bad ? 1 : 0)
