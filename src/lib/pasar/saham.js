import { useEffect, useState } from 'react'
import SAHAM from '../../data/saham.js'
import { pasarFetch } from './http.js'

/* Harga saham IDX dari Yahoo Finance.

   Endpoint yang dipakai adalah `v8/finance/chart/<KODE>.JK`, satu-satunya yang
   masih terbuka tanpa crumb dan sekaligus mengembalikan harga terakhir plus
   riwayat harian. Endpoint `v7/finance/quote` sekarang 401, jadi tidak dipakai.

   Yahoo tidak mengirim header CORS: `vite.config.js` (dev) dan `vercel.json`
   (produksi) memetakan `/api/quote/<KODE>.JK` ke endpoint itu.

   `meta.previousClose` TIDAK bisa dipercaya — BBCA 10 Nov 2026 punya
   previousClose 8.675 padahal harga 5.325 (efek aksi korporasi). Perubahan
   harian dihitung dari dua titik terakhir riwayat, bukan dari meta itu. */

/* Daftar emiten (`[kode, nama]`) dari `npm run saham:refresh`. Disimpan lokal
   supaya pencarian tidak butuh jaringan dan tidak ada permintaan per ketikan. */
export const SAHAM_LIST = SAHAM

const NAME = new Map(SAHAM)
export const sahamName = (code) => NAME.get(String(code ?? '').toUpperCase()) ?? ''

const CACHE_KEY = (code) => `avara:saham:v1:${code}`
/* Harga bergerak selama jam bursa; 15 menit cukup segar untuk isian total
   tanpa memanggil Yahoo setiap kali form dibuka. */
const CACHE_MS = 15 * 60 * 1000
const inflight = new Map()

/* Tanggal bursa memakai WIB, bukan zona perangkat. */
const dayOf = (seconds) =>
  new Date(seconds * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })

/* Ambil riwayat + harga terakhir dari respons `chart`. Murni supaya bisa diuji
   tanpa browser. Hari dengan `close` kosong (saham disuspend) dilewati. */
export function parseSahamChart(json) {
  const result = json?.chart?.result?.[0]
  if (!result) return null
  const meta = result.meta ?? {}
  if (meta.currency && meta.currency !== 'IDR') return null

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
  if (!rows.length) return null
  rows.sort((a, b) => a.day.localeCompare(b.day))

  const market = Number(meta.regularMarketPrice)
  return {
    code: String(meta.symbol ?? '').replace(/\.JK$/, '').toUpperCase(),
    price: market > 0 ? market : rows[rows.length - 1].close,
    rows,
  }
}

export function cachedSaham(code) {
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY(code)))
    if (!saved || !Array.isArray(saved.rows) || saved.rows.length < 2) return null
    return saved
  } catch {
    return null
  }
}

export async function fetchSaham(code) {
  const key = String(code ?? '').trim().toUpperCase()
  if (!/^[A-Z0-9]{4}$/.test(key)) return null
  /* Grafik dan form bisa meminta kode yang sama hampir bersamaan. */
  const pending = inflight.get(key)
  if (pending) return pending
  const run = (async () => {
    const res = await pasarFetch(`/api/quote/${key}.JK`)
    if (!res.ok) throw new Error(`harga ${res.status}`)
    const data = parseSahamChart(await res.json())
    if (!data) throw new Error('harga kosong')
    const saved = { ...data, at: Date.now() }
    try { localStorage.setItem(CACHE_KEY(key), JSON.stringify(saved)) } catch { /* penyimpanan penuh */ }
    return saved
  })()
  inflight.set(key, run)
  try { return await run } finally { inflight.delete(key) }
}

/* Cache basi lebih berguna daripada tidak ada harga sama sekali. */
export async function loadSaham(code) {
  const key = String(code ?? '').trim().toUpperCase()
  if (!/^[A-Z0-9]{4}$/.test(key)) return null
  const saved = cachedSaham(key)
  if (saved && Date.now() - saved.at < CACHE_MS) return saved
  const fresh = await fetchSaham(key).catch(() => null)
  return fresh ?? saved
}

/* Harga terbaru untuk mengisi total pembelian. Cache dibaca dulu supaya kolom
   total langsung terisi tanpa menunggu jaringan. */
export function useSahamLatest(code) {
  const key = String(code ?? '').trim().toUpperCase()
  const latestOf = (data) =>
    data && data.rows.length ? { price: data.price, day: data.rows[data.rows.length - 1].day } : null
  const [latest, setLatest] = useState(() => latestOf(cachedSaham(key)))

  useEffect(() => {
    let alive = true
    if (!/^[A-Z0-9]{4}$/.test(key)) {
      setLatest(null)
      return undefined
    }
    setLatest(latestOf(cachedSaham(key)))
    loadSaham(key).then((data) => { if (alive) setLatest(latestOf(data)) })
    return () => { alive = false }
  }, [key])

  return latest
}

/* Pencarian kode atau nama. Kode persis di atas, lalu awalan kode, lalu nama
   perusahaan — satu ketikan "bank" tetap menemukan BBCA/BBRI tanpa harus tahu
   kodenya. Kueri kosong sengaja tidak menampilkan apa pun. */
export function searchSaham(query, limit = 8) {
  const q = String(query ?? '').trim().toUpperCase()
  if (!q) return []
  const exact = []
  const prefix = []
  const named = []
  for (const [code, name] of SAHAM_LIST) {
    if (code === q) exact.push([code, name])
    else if (code.startsWith(q)) prefix.push([code, name])
    else if (name.toUpperCase().includes(q)) named.push([code, name])
  }
  return [...exact, ...prefix, ...named].slice(0, limit)
}

/* "9 Nov" — catatan sumber di bawah grafik dan di form. */
export const sahamDayLabel = (day) =>
  day ? new Date(day + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : ''
