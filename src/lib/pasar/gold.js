import { useEffect, useState } from 'react'
import { pasarFetch } from './http.js'

/* Harga emas harian dari GoldPedia.

   GoldPedia menyajikan riwayat sebagai berkas JS (`/charts/<merek>.js`) berisi
   `const allData = { jual: [...], beli: [...] }`. Berkas itu tidak punya header
   CORS, jadi browser tidak bisa memanggilnya langsung: `vite.config.js` (dev)
   dan `vercel.json` (produksi) memetakan `/api/gold/<berkas>` ke sana.

   Label `jual`/`beli` TIDAK bisa dipercaya. Untuk emas batangan Antam/Galeri24
   `jual` memang lebih tinggi dari `beli`, tetapi pada semua merek digital
   terbalik (mis. Treasury 9 Nov 2026: jual 2.356.328, beli 2.436.841). Harga
   beli tidak mungkin di bawah buyback, jadi yang lebih TINGGI selalu harga beli
   dan yang lebih rendah buyback. Itu yang dipakai grafik dan form. */

export const GOLD_SOURCES = {
  Antam: 'antam2.js',
  Galeri24: 'galeri24.js',
  Treasury: 'treasury.js',
  Pegadaian: 'pegadaian.js',
  Indogold: 'indogold.js',
  LakuEmas: 'lakuemas.js',
  Pluang: 'pluang.js',
}

export const hasGoldChart = (provider) => !!GOLD_SOURCES[provider]

/* GoldPedia menambal awal seri dengan titik 2000-01-01. */
const FIRST_REAL_DAY = '2001-01-02'
const CACHE_KEY = (provider) => `avara:gold:v1:${provider}`
/* Harga diperbarui sekali sehari (±10.00 WIB); 3 jam cukup segar untuk dibuka
   berulang kali tanpa memanggil server tiap render. */
const CACHE_MS = 3 * 60 * 60 * 1000

/* Ambil pasangan tanggal+nilai di antara dua penanda blok. `x: new Date(...)`
   hanya muncul di dalam `jual`/`beli`, jadi potongan teks aman dipindai. */
function pointsBetween(text, from, to) {
  const slice = text.slice(from, to)
  const out = []
  const re = /new Date\('(\d{4}-\d{2}-\d{2})'\)\s*,\s*y:\s*(\d+(?:\.\d+)?)/g
  let m
  while ((m = re.exec(slice)) !== null) out.push([m[1], Number(m[2])])
  return out
}

/* `jual` dan `beli` digabung per tanggal, lalu dinormalkan jadi beli/buyback.
   Urutan blok tidak diasumsikan: tiap penanda dipotong sampai penanda berikutnya. */
export function parseGoldChart(text) {
  if (typeof text !== 'string') return []
  const marks = [
    ['jual', text.indexOf('jual:')],
    ['beli', text.indexOf('beli:')],
  ].filter(([, at]) => at >= 0).sort((a, b) => a[1] - b[1])
  if (!marks.length) return []

  const rows = new Map()
  const put = (points, side) => {
    for (const [day, value] of points) {
      if (day < FIRST_REAL_DAY || !(value > 0)) continue
      const row = rows.get(day) ?? { day }
      row[side] = value
      rows.set(day, row)
    }
  }
  marks.forEach(([side, at], i) => {
    put(pointsBetween(text, at, marks[i + 1]?.[1] ?? text.length), side)
  })

  return [...rows.values()]
    .map(({ day, jual, beli }) => {
      const a = jual ?? beli
      const b = beli ?? jual
      return { day, buy: Math.max(a, b), sellback: Math.min(a, b) }
    })
    .sort((a, b) => a.day.localeCompare(b.day))
}

export function cachedGold(provider) {
  if (!hasGoldChart(provider)) return null
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY(provider)))
    if (!saved || !Array.isArray(saved.rows) || saved.rows.length < 2) return null
    return saved
  } catch {
    return null
  }
}

const inflight = new Map()

export async function fetchGold(provider) {
  const file = GOLD_SOURCES[provider]
  if (!file) return null
  /* Dua komponen bisa meminta merek yang sama hampir bersamaan (grafik dan
     form). Satu permintaan per merek cukup. */
  const pending = inflight.get(provider)
  if (pending) return pending
  const run = (async () => {
    const res = await pasarFetch(`/api/gold/${file}`)
    if (!res.ok) throw new Error(`grafik ${res.status}`)
    const rows = parseGoldChart(await res.text())
    if (rows.length < 2) throw new Error('grafik kosong')
    const data = { rows, at: Date.now() }
    try { localStorage.setItem(CACHE_KEY(provider), JSON.stringify(data)) } catch { /* penyimpanan penuh */ }
    return data
  })()
  inflight.set(provider, run)
  try { return await run } finally { inflight.delete(provider) }
}

/* Selalu mengembalikan sesuatu yang bisa ditampilkan: cache basi lebih baik
   daripada tidak ada grafik sama sekali saat jaringan gagal. */
export async function loadGold(provider) {
  if (!hasGoldChart(provider)) return null
  const saved = cachedGold(provider)
  if (saved && Date.now() - saved.at < CACHE_MS) return saved
  const fresh = await fetchGold(provider).catch(() => null)
  return fresh ?? saved
}

export const latestOf = (data) =>
  data && data.rows.length ? data.rows[data.rows.length - 1] : null

/* Harga terbaru satu merek untuk mengisi total pembelian. Cache dibaca dulu
   supaya kolom total langsung terisi tanpa menunggu jaringan. */
export function useGoldLatest(provider) {
  const [latest, setLatest] = useState(() => latestOf(cachedGold(provider)))

  useEffect(() => {
    let alive = true
    if (!hasGoldChart(provider)) {
      setLatest(null)
      return undefined
    }
    setLatest(latestOf(cachedGold(provider)))
    loadGold(provider).then((data) => { if (alive) setLatest(latestOf(data)) })
    return () => { alive = false }
  }, [provider])

  return latest
}

/* "9 Nov" — cukup untuk catatan sumber di bawah grafik dan di form. */
export const goldDayLabel = (day) =>
  day ? new Date(day + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : ''
