import CRYPTO from '../../data/crypto.js'
import { pasarFetch } from './http.js'

/* Harga crypto dari Indodax, langsung dalam rupiah.

   Indodax menjual crypto berpasangan rupiah (`BTCIDR`) dan punya riwayat candle harian di
   `/tradingview/history_v2` (waktu dalam detik, tiap candle `{ Time, Open, High, Low, Close,
   Volume }`). Tidak ada kurs yang perlu dikalikan: harga sudah rupiah sesuai yang dilihat
   pengguna di bursa lokal. Indodax tidak mengirim header CORS, jadi permintaan lewat
   `/api/indodax/history` (proxy Vite + rewrite Vercel).

   Candle terakhir adalah hari berjalan, bukan penutupan, sehingga harga terakhir = harga
   terkini. Perubahan harian dihitung dari dua titik terakhir, sama seperti saham (lihat
   catatan `previousClose` di saham.js). Hari tanpa transaksi tidak punya candle dan
   dilewati begitu saja.

   Yang disimpan di cache: `{ rows: [{ day, close }], at }`.

   Daftar koin TIDAK dibatasi: semua pasangan rupiah di Indodax (`/api/pairs`) tampil dan bisa
   dicari, diurutkan dengan koin populer di data/crypto.js dulu, sisanya menurut volume 24 jam
   (`/api/summaries`). Sebelum daftar itu terunduh (atau saat Indodax tak terjangkau), yang
   dipakai daftar tersimpan, lalu daftar populer bawaan. */

const idOf = (id) => String(id ?? '').trim().toUpperCase()

/* Daftar koin yang berlaku sekarang: [[kode, nama, pasangan]]. Referensinya hanya berganti
   saat daftar baru masuk, jadi aman dipakai sebagai snapshot useSyncExternalStore. */
let coins = CRYPTO
let byId = new Map(CRYPTO.map(([id, name, pair]) => [id, { name, pair }]))
let warmed = false
const listeners = new Set()

function applyCoins(list, notify) {
  coins = list
  byId = new Map(list.map(([id, name, pair]) => [id, { name, pair }]))
  if (notify) for (const fn of listeners) fn()
}

/* Daftar tersimpan dibaca sekali, pada pemakaian pertama, supaya koin di luar daftar populer
   langsung dikenal sebelum jaringan menjawab. */
function warm() {
  if (warmed) return
  warmed = true
  const saved = readCache(COINS_KEY)
  if (saved && Array.isArray(saved.list) && saved.list.length) applyCoins(saved.list, false)
}

export function cryptoCoins() { warm(); return coins }
export function cryptoIds() { return cryptoCoins().map(([id]) => id) }
export function subscribeCoins(fn) { listeners.add(fn); return () => listeners.delete(fn) }
export const cryptoName = (id) => { warm(); return byId.get(idOf(id))?.name ?? '' }
/* Pasangan Indodax untuk riwayat harga, mis. `BTCIDR`. Null bila koinnya tak dikenal. */
export const cryptoSymbol = (id) => { warm(); return byId.get(idOf(id))?.pair ?? null }

export const HISTORY_URL = '/api/indodax/history'
export const PAIRS_URL = '/api/indodax/pairs'
export const SUMMARIES_URL = '/api/indodax/summaries'
const COINS_KEY = 'avara:crypto-list:v1'
const COINS_MS = 6 * 60 * 60 * 1000
/* Paling banyak 3 riwayat diunduh bersamaan: daftar panjang yang digulir cepat tidak
   boleh melewati batas publik Indodax (180 permintaan/menit). */
const MAX_PARALLEL = 3

/* v2: bentuk cache lama (dolar Yahoo + kurs) tidak dipakai lagi. */
const CACHE_KEY = (id) => `avara:crypto:v2:${id}`
const CACHE_MS = 15 * 60 * 1000
const WINDOW_DAYS = 365
/* Alamat dibulatkan per 10 menit supaya sama untuk semua pengguna dalam rentang itu dan
   cache CDN (s-maxage=600 di vercel.json) benar-benar terpakai. */
const BUCKET_S = 600

/* Tanggal memakai WIB, sama dengan saham dan emas. */
const dayOf = (seconds) =>
  new Date(seconds * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })

/* Alamat riwayat harian satu pasangan untuk satu tahun terakhir. */
export function historyUrl(pair, nowMs = Date.now()) {
  const to = Math.floor(nowMs / 1000 / BUCKET_S) * BUCKET_S
  const from = to - WINDOW_DAYS * 86400
  return `${HISTORY_URL}?symbol=${encodeURIComponent(pair)}&tf=1D&from=${from}&to=${to}`
}

/* Candle Indodax → `[{ time (detik), close }]`. Bentuk utamanya larik `{ Time, Close, … }`;
   bentuk UDF TradingView (`{ s, t: [], c: [] }`) ikut diterima karena endpoint yang sama
   memakai keduanya di beberapa versi. Waktu dalam milidetik dinormalkan ke detik. */
function candlesOf(json) {
  if (Array.isArray(json)) {
    return json.map((c) => ({ time: Number(c?.Time ?? c?.time), close: Number(c?.Close ?? c?.close) }))
  }
  if (json && Array.isArray(json.t) && Array.isArray(json.c) && (json.s == null || json.s === 'ok')) {
    return json.t.map((t, i) => ({ time: Number(t), close: Number(json.c[i]) }))
  }
  return null
}

/* Riwayat rupiah satu koin: baris `{ day, close }` urut tanggal. Candle tanpa harga atau
   waktu dilewati; dua candle di hari yang sama jadi satu (yang terakhir menang). Butuh
   minimal dua titik untuk perubahan harian. */
export function parseCryptoChart(json) {
  const candles = candlesOf(json)
  if (!candles) return null
  const rows = []
  for (const { time, close } of candles) {
    if (!(close > 0) || !(time > 0)) continue
    const day = dayOf(time > 1e12 ? time / 1000 : time)
    const prev = rows[rows.length - 1]
    if (prev && prev.day === day) prev.close = close
    else rows.push({ day, close })
  }
  rows.sort((a, b) => a.day.localeCompare(b.day))
  return rows.length >= 2 ? { rows } : null
}

function readCache(key) {
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}
function writeCache(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* penyimpanan penuh */ }
}

/* Respons `/api/pairs` (+ `/api/summaries` untuk volume) → [[kode, nama, pasangan]], atau
   null bila tak ada pasangan rupiah yang terbaca. Hanya pasangan rupiah. Nama diambil dari
   `description` ("Bitcoin / Rupiah" → "Bitcoin"), kode bila tak ada; nama di data/crypto.js
   menang untuk koin populer. Koin populer yang tidak ada di Indodax dibuang. */
const CODE = /^[A-Z0-9]{1,12}$/
export function parseCoins(pairs, summaries) {
  const found = new Map()
  for (const p of Array.isArray(pairs) ? pairs : []) {
    const rawId = String(p?.id ?? p?.ticker_id ?? '').replace('_', '').toLowerCase()
    const base = String(p?.base_currency ?? (rawId.endsWith('idr') ? 'idr' : '')).toLowerCase()
    if (base !== 'idr') continue
    const code = String(p?.traded_currency_unit || p?.traded_currency || (rawId.endsWith('idr') ? rawId.slice(0, -3) : '')).toUpperCase()
    if (!CODE.test(code)) continue
    const cleaned = String(p?.description ?? '').replace(/\s*\/\s*(rupiah|idr)\s*$/i, '').trim()
    found.set(code, cleaned || code)
  }
  const vol = new Map()
  for (const [key, t] of Object.entries(summaries?.tickers ?? {})) {
    const m = /^([a-z0-9]+)_idr$/i.exec(key)
    if (!m) continue
    const code = m[1].toUpperCase()
    vol.set(code, Number(t?.vol_idr) || 0)
    if (!found.has(code) && CODE.test(code)) found.set(code, code)
  }
  if (!found.size) return null
  const popular = CRYPTO.filter(([id]) => found.has(id)).map(([id, name, pair]) => [id, name, pair])
  const seen = new Set(popular.map(([id]) => id))
  const rest = [...found].filter(([id]) => !seen.has(id))
    .sort((a, b) => (vol.get(b[0]) ?? 0) - (vol.get(a[0]) ?? 0) || a[0].localeCompare(b[0]))
    .map(([id, name]) => [id, name, `${id}IDR`])
  return [...popular, ...rest]
}

/* Muat daftar koin Indodax. Daftar tersimpan dipakai selama 6 jam; bila Indodax tak
   terjangkau, daftar yang sudah ada (tersimpan atau populer bawaan) tetap berlaku. */
let coinsInflight = null
export function loadCoins() {
  warm()
  const saved = readCache(COINS_KEY)
  if (saved && Array.isArray(saved.list) && saved.list.length && Date.now() - saved.at < COINS_MS) return Promise.resolve(coins)
  if (coinsInflight) return coinsInflight
  const get = async (url) => {
    const res = await pasarFetch(url)
    if (!res.ok) throw new Error(`${url} ${res.status}`)
    return res.json()
  }
  coinsInflight = Promise.allSettled([get(PAIRS_URL), get(SUMMARIES_URL)])
    .then(([p, s]) => {
      const list = parseCoins(p.value, s.value)
      if (list) {
        writeCache(COINS_KEY, { list, at: Date.now() })
        applyCoins(list, true)
      }
      return coins
    })
    .finally(() => { coinsInflight = null })
  return coinsInflight
}

export function cachedCrypto(id) {
  const saved = readCache(CACHE_KEY(idOf(id)))
  return saved && Array.isArray(saved.rows) && saved.rows.length >= 2 ? saved : null
}

const inflight = new Map()
const once = (key, run) => {
  const pending = inflight.get(key)
  if (pending) return pending
  const p = run()
  inflight.set(key, p)
  return p.finally(() => inflight.delete(key))
}

let active = 0
const waiting = []
async function slot(run) {
  if (active >= MAX_PARALLEL) await new Promise((go) => waiting.push(go))
  active++
  try { return await run() } finally { active--; waiting.shift()?.() }
}

export async function fetchCrypto(id) {
  const key = idOf(id)
  const pair = cryptoSymbol(key)
  if (!pair) return null
  return once(key, () => slot(async () => {
    const res = await pasarFetch(historyUrl(pair))
    if (!res.ok) throw new Error(`crypto ${res.status}`)
    const data = parseCryptoChart(await res.json())
    if (!data) throw new Error('crypto kosong')
    const saved = { ...data, at: Date.now() }
    writeCache(CACHE_KEY(key), saved)
    return saved
  }))
}

/* Cache basi lebih berguna daripada tidak ada harga sama sekali. */
export async function loadCrypto(id) {
  const key = idOf(id)
  if (!cryptoSymbol(key)) return null
  const saved = cachedCrypto(key)
  if (saved && Date.now() - saved.at < CACHE_MS) return saved
  const fresh = await fetchCrypto(key).catch(() => null)
  return fresh ?? saved
}

/* Cari dari kode atau nama; kata "crypto"/"kripto" menampilkan semuanya. Kode persis di
   atas, lalu awalan kode, lalu nama. Kueri kosong tidak menampilkan apa pun. */
export function searchCrypto(query, limit = 10) {
  const q = String(query ?? '').trim().toUpperCase()
  if (!q) return []
  const all = cryptoCoins()
  if (q.length >= 2 && ('CRYPTO'.startsWith(q) || 'KRIPTO'.startsWith(q))) return all.slice(0, limit)
  const exact = []
  const prefix = []
  const named = []
  for (const row of all) {
    const [id, name] = row
    if (id === q) exact.push(row)
    else if (id.startsWith(q)) prefix.push(row)
    else if (name.toUpperCase().includes(q)) named.push(row)
  }
  return [...exact, ...prefix, ...named].slice(0, limit)
}

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
const nfSmall = new Intl.NumberFormat('id-ID', { maximumSignificantDigits: 3, maximumFractionDigits: 8 })

/* Harga satu koin dalam rupiah. Koin besar dibulatkan seperti rupiah biasa; koin murah
   (SHIB, PEPE) butuh desimal, kalau tidak semuanya tampil "Rp 0". */
export function hargaKripto(n) {
  const v = Number(n)
  if (!Number.isFinite(v)) return 'Rp\u00A0—'
  const body = v >= 1000 ? new Intl.NumberFormat('id-ID').format(Math.round(v)) : v >= 1 ? nf.format(v) : nfSmall.format(v)
  return 'Rp\u00A0' + body
}
