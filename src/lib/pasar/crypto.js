import CRYPTO from '../../data/crypto.js'

/* Harga crypto dari Yahoo Finance, dalam rupiah.

   Yahoo menjual crypto dalam dolar (`BTC-USD`) lewat endpoint chart yang sama dengan
   saham, jadi proxy yang sudah ada dipakai ulang: `/api/quote/BTC-USD`. Rupiahnya
   dihitung di sini dari kurs `USDIDR=X` (satu berkas kecil, `/api/fx/usdidr`),
   dikalikan per hari: tiap titik riwayat memakai kurs hari itu, atau kurs terakhir
   sebelumnya saat pasar valas libur (crypto jalan tiap hari, valas hanya hari kerja).

   Titik terakhir dari Yahoo adalah harga berjalan hari ini, bukan penutupan, sehingga
   harga terakhir = harga terkini. Perubahan harian dihitung dari dua titik terakhir,
   sama seperti saham (lihat catatan `previousClose` di saham.js).

   Yang disimpan di cache sudah rupiah, beserta harga dolar dan kurs yang dipakai supaya
   halaman detail bisa menampilkannya tanpa menghitung ulang. */

export const CRYPTO_LIST = CRYPTO

const BY_ID = new Map(CRYPTO.map(([id, name, yahoo]) => [id, { name, yahoo }]))
const idOf = (id) => String(id ?? '').trim().toUpperCase()
export const cryptoName = (id) => BY_ID.get(idOf(id))?.name ?? ''
export const cryptoSymbol = (id) => BY_ID.get(idOf(id))?.yahoo ?? null
export const CRYPTO_IDS = CRYPTO.map(([id]) => id)

export const KURS_URL = '/api/fx/usdidr'

const CACHE_KEY = (id) => `avara:crypto:v1:${id}`
const KURS_KEY = 'avara:kurs:v1'
const CACHE_MS = 15 * 60 * 1000
const KURS_MS = 60 * 60 * 1000

/* Tanggal memakai WIB, sama dengan saham dan emas. */
const dayOf = (seconds) =>
  new Date(seconds * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })

/* Baris `{ day, close }` dari respons chart Yahoo. Hari tanpa close dilewati; dua titik
   di hari yang sama jadi satu (yang terakhir menang). */
function parseRows(json, { currency } = {}) {
  const result = json?.chart?.result?.[0]
  if (!result) return null
  const cur = result.meta?.currency
  if (currency && cur && cur !== currency) return null
  const stamps = Array.isArray(result.timestamp) ? result.timestamp : []
  const closes = result.indicators?.quote?.[0]?.close ?? []
  const rows = []
  for (let i = 0; i < stamps.length; i++) {
    const value = Number(closes[i])
    if (!(value > 0)) continue
    const day = dayOf(stamps[i])
    const prev = rows[rows.length - 1]
    if (prev && prev.day === day) prev.close = value
    else rows.push({ day, close: value })
  }
  rows.sort((a, b) => a.day.localeCompare(b.day))
  return rows
}

/* Riwayat dolar satu koin. Butuh minimal dua titik untuk perubahan harian. */
export function parseCryptoChart(json) {
  const rows = parseRows(json, { currency: 'USD' })
  return rows && rows.length >= 2 ? { rows } : null
}

/* Riwayat kurs USD→IDR. Satu titik sudah cukup (dipakai sebagai kurs tetap). */
export function parseKursChart(json) {
  const rows = parseRows(json)
  return rows && rows.length >= 1 ? { rows } : null
}

/* Kalikan riwayat dolar dengan kurs. Titik sebelum kurs pertama memakai kurs pertama.
   Mengembalikan `{ rows, usd, kurs }`; `usd` dan `kurs` = nilai di titik terakhir. */
export function toRupiah(usdRows, kursRows) {
  if (!usdRows?.length || !kursRows?.length) return null
  const kurs = [...kursRows].sort((a, b) => a.day.localeCompare(b.day))
  let k = 0
  const rows = usdRows.map((r) => {
    while (k + 1 < kurs.length && kurs[k + 1].day <= r.day) k++
    return { day: r.day, close: r.close * kurs[k].close }
  })
  return { rows, usd: usdRows[usdRows.length - 1].close, kurs: kurs[k].close }
}

function readCache(key) {
  try { return JSON.parse(localStorage.getItem(key)) } catch { return null }
}
function writeCache(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* penyimpanan penuh */ }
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

/* Kurs dipakai semua koin, jadi satu permintaan dibagi bersama. Kurs lama tetap lebih
   baik daripada tidak ada rupiah sama sekali. */
export async function loadKurs() {
  const saved = readCache(KURS_KEY)
  const ok = saved && Array.isArray(saved.rows) && saved.rows.length >= 1
  if (ok && Date.now() - saved.at < KURS_MS) return saved
  const fresh = await once('kurs', async () => {
    const res = await fetch(KURS_URL)
    if (!res.ok) throw new Error(`kurs ${res.status}`)
    const data = parseKursChart(await res.json())
    if (!data) throw new Error('kurs kosong')
    const next = { ...data, at: Date.now() }
    writeCache(KURS_KEY, next)
    return next
  }).catch(() => null)
  return fresh ?? (ok ? saved : null)
}

export async function fetchCrypto(id) {
  const key = idOf(id)
  const symbol = cryptoSymbol(key)
  if (!symbol) return null
  return once(key, async () => {
    const [res, kurs] = await Promise.all([fetch(`/api/quote/${symbol}`), loadKurs()])
    if (!res.ok) throw new Error(`crypto ${res.status}`)
    const usd = parseCryptoChart(await res.json())
    if (!usd) throw new Error('crypto kosong')
    if (!kurs) throw new Error('kurs belum tersedia')
    const data = toRupiah(usd.rows, kurs.rows)
    const saved = { ...data, at: Date.now() }
    writeCache(CACHE_KEY(key), saved)
    return saved
  })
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
  if (q.length >= 2 && ('CRYPTO'.startsWith(q) || 'KRIPTO'.startsWith(q))) return CRYPTO.slice(0, limit)
  const exact = []
  const prefix = []
  const named = []
  for (const row of CRYPTO) {
    const [id, name] = row
    if (id === q) exact.push(row)
    else if (id.startsWith(q)) prefix.push(row)
    else if (name.toUpperCase().includes(q)) named.push(row)
  }
  return [...exact, ...prefix, ...named].slice(0, limit)
}

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
const nfSmall = new Intl.NumberFormat('id-ID', { maximumSignificantDigits: 3, maximumFractionDigits: 8 })
const nfUsd = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
const nfUsdSmall = new Intl.NumberFormat('id-ID', { maximumSignificantDigits: 3, maximumFractionDigits: 8 })

/* Harga satu koin dalam rupiah. Koin besar dibulatkan seperti rupiah biasa; koin murah
   (SHIB, PEPE) butuh desimal, kalau tidak semuanya tampil "Rp 0". */
export function hargaKripto(n) {
  const v = Number(n)
  if (!Number.isFinite(v)) return 'Rp\u00A0—'
  const body = v >= 1000 ? new Intl.NumberFormat('id-ID').format(Math.round(v)) : v >= 1 ? nf.format(v) : nfSmall.format(v)
  return 'Rp\u00A0' + body
}

/* Harga dolar untuk rincian di halaman detail. */
export function hargaUsd(n) {
  const v = Number(n)
  if (!Number.isFinite(v)) return '—'
  return 'US$\u00A0' + (v >= 1 ? nfUsd.format(v) : nfUsdSmall.format(v))
}
