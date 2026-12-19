import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { SAHAM_LIST, cachedSaham, loadSaham, sahamName } from './saham.js'
import { GOLD_SOURCES, cachedGold, loadGold } from './gold.js'
import { cachedCrypto, cryptoCoins, loadCoins, loadCrypto, searchCrypto, subscribeCoins } from './crypto.js'
import { LOT } from '../finance/investasi.js'
import { pasarFetch } from './http.js'

/* Bagian "Jelajahi" di halaman Investasi: IHSG, daftar emas, saham, dan crypto
   yang bisa dicari tanpa harus dimiliki dulu.

   Tidak ada sumber data baru kecuali IHSG. Saham memakai `loadSaham`, emas
   memakai `loadGold`, crypto memakai `loadCrypto` — cache, proxy, dan aturan
   "cache basi tetap dipakai saat jaringan gagal" ikut dari sana. File ini hanya
   menyeragamkan keempatnya (saham, emas, crypto, indeks) jadi satu bentuk
   `{ rows }` supaya daftar, detail, dan grafik tidak perlu bercabang di mana-mana. */

/* ---------- Indeks (IHSG) ---------- */

/* `/api/index/ihsg` diteruskan ke `v8/finance/chart/^JKSE` (vite.config.js untuk
   dev, vercel.json untuk produksi). Karakter `^` ditulis %5E di sisi proxy
   supaya tidak diubah-ubah oleh rewrite. */
export const INDEKS = {
  IHSG: { name: 'Indeks Harga Saham Gabungan', url: '/api/index/ihsg' },
}

const INDEKS_CACHE = (id) => `avara:indeks:v1:${id}`
const INDEKS_MS = 15 * 60 * 1000
const dayOf = (seconds) =>
  new Date(seconds * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })

/* Sama dengan `parseSahamChart`, tanpa pemeriksaan mata uang: indeks dinyatakan
   dalam poin, bukan rupiah, dan Yahoo tidak selalu mengisi `currency` untuknya. */
export function parseIndeksChart(json) {
  const result = json?.chart?.result?.[0]
  if (!result) return null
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
  if (rows.length < 2) return null
  rows.sort((a, b) => a.day.localeCompare(b.day))
  return { rows }
}

export function cachedIndeks(id) {
  if (!INDEKS[id]) return null
  try {
    const saved = JSON.parse(localStorage.getItem(INDEKS_CACHE(id)))
    if (!saved || !Array.isArray(saved.rows) || saved.rows.length < 2) return null
    return saved
  } catch {
    return null
  }
}

const inflight = new Map()

export async function fetchIndeks(id) {
  const src = INDEKS[id]
  if (!src) return null
  const pending = inflight.get(id)
  if (pending) return pending
  const run = (async () => {
    const res = await pasarFetch(src.url)
    if (!res.ok) throw new Error(`indeks ${res.status}`)
    const data = parseIndeksChart(await res.json())
    if (!data) throw new Error('indeks kosong')
    const saved = { ...data, at: Date.now() }
    try { localStorage.setItem(INDEKS_CACHE(id), JSON.stringify(saved)) } catch { /* penyimpanan penuh */ }
    return saved
  })()
  inflight.set(id, run)
  try { return await run } finally { inflight.delete(id) }
}

export async function loadIndeks(id) {
  if (!INDEKS[id]) return null
  const saved = cachedIndeks(id)
  if (saved && Date.now() - saved.at < INDEKS_MS) return saved
  const fresh = await fetchIndeks(id).catch(() => null)
  return fresh ?? saved
}

/* ---------- Bentuk seragam: saham | emas | crypto | indeks ---------- */

/* Nilai yang digambar dan dibandingkan: harga beli untuk emas, penutupan untuk
   saham, crypto, dan indeks. */
export const valueOf = (kind, row) => (kind === 'emas' ? row.buy : row.close)

export const cachedOf = (kind, id) =>
  kind === 'saham' ? cachedSaham(id)
    : kind === 'emas' ? cachedGold(id)
      : kind === 'crypto' ? cachedCrypto(id) : cachedIndeks(id)

export const loadOf = (kind, id) =>
  kind === 'saham' ? loadSaham(id)
    : kind === 'emas' ? loadGold(id)
      : kind === 'crypto' ? loadCrypto(id) : loadIndeks(id)

/* Harga terakhir + perubahan harian. Harian = dua titik riwayat terakhir, bukan
   `meta.previousClose` Yahoo yang bisa meleset karena aksi korporasi (lihat
   catatan di saham.js). Mengembalikan null kalau datanya belum cukup. */
export function quoteOf(kind, data) {
  const rows = data?.rows ?? []
  if (!rows.length) return null
  const last = rows[rows.length - 1]
  const prev = rows.length > 1 ? rows[rows.length - 2] : null
  const price = valueOf(kind, last)
  const before = prev ? valueOf(kind, prev) : null
  const delta = before != null ? price - before : 0
  return {
    price,
    before,
    delta,
    pct: before ? (delta / before) * 100 : 0,
    day: last.day,
    sellback: kind === 'emas' ? last.sellback : null,
  }
}

/* Perubahan harian di titik mana pun (dipakai saat grafik di-scrub): titik itu
   dibanding titik tepat sebelumnya di seluruh riwayat, bukan di rentang yang
   sedang ditampilkan. */
export function changeAt(kind, rows, day) {
  const i = rows.findIndex((r) => r.day === day)
  if (i < 1) return { delta: 0, pct: 0, before: null }
  const price = valueOf(kind, rows[i])
  const before = valueOf(kind, rows[i - 1])
  const delta = price - before
  return { delta, pct: before ? (delta / before) * 100 : 0, before }
}

export function extent(kind, rows) {
  if (!rows.length) return null
  let high = -Infinity
  let low = Infinity
  for (const r of rows) {
    const v = valueOf(kind, r)
    if (v > high) high = v
    if (v < low) low = v
  }
  return { high, low }
}

/* Satu hook untuk semua jenis. Cache dibaca sinkron supaya baris daftar tidak
   berkedip, lalu diperbarui dari jaringan. Hasil milik kode sebelumnya tidak
   pernah bocor ke kode baru (kunci ikut disimpan).

   `enabled` = false menahan permintaan jaringan (cache tetap dibaca). Baris
   daftar memakainya supaya hanya baris yang terlihat di layar yang memanggil
   Yahoo; tanpa itu, satu ketikan di kotak cari bisa memicu sepuluh permintaan
   grafik setahun sekaligus. */
export function useQuote(kind, id, enabled = true) {
  const key = `${kind}:${id}`
  const snap = () => {
    const data = cachedOf(kind, id)
    return { key, data, status: data ? 'ready' : 'loading' }
  }
  const [state, setState] = useState(snap)

  useEffect(() => {
    let alive = true
    setState(snap())
    if (!enabled) return () => { alive = false }
    loadOf(kind, id).then((data) => {
      if (!alive) return
      setState((s) => (data
        ? { key, data, status: 'ready' }
        : s.data ? s : { key, data: null, status: 'error' }))
    })
    return () => { alive = false }
  }, [key, enabled]) // eslint-disable-line react-hooks/exhaustive-deps

  return state.key === key ? state : { key, data: null, status: 'loading' }
}

/* ---------- Daftar & pencarian ---------- */

/* Kode yang ditampilkan di "Saham populer" saat belum mencari apa pun. Yang
   tidak ada di daftar emiten (mis. delisting) otomatis tersaring. */
const POPULER_KODE = ['BBCA', 'BBRI', 'BMRI', 'BBNI', 'TLKM', 'ASII', 'GOTO', 'ANTM', 'ADRO', 'UNVR', 'BREN', 'AMMN']
export const POPULER = POPULER_KODE.filter((c) => !!sahamName(c))

export const EMAS_LIST = Object.keys(GOLD_SOURCES)

/* Semua koin rupiah di Indodax: `[[kode, nama, pasangan]]`, populer dulu lalu menurut volume.
   Berganti referensi saat daftar terbaru dari Indodax masuk, sehingga pemakainya render
   ulang sendiri. Memicu pemuatan daftar pada pemakaian pertama (cache 6 jam). */
export function useCryptoCoins() {
  useEffect(() => { loadCoins() }, [])
  return useSyncExternalStore(subscribeCoins, cryptoCoins)
}

/* Bentuk emas harus SAMA dengan `EMAS_TILES` di InvestmentForm.jsx: kuncinya
   (`investKey`) dibangun dari subtype + provider, jadi beda satu huruf saja
   membuat pembelian dari tab Pasar menjadi baris aset kembar di portofolio. */
export const EMAS_BENTUK = {
  Antam: 'batangan',
  Galeri24: 'batangan',
  Treasury: 'digital',
  Pegadaian: 'digital',
  Indogold: 'digital',
  LakuEmas: 'digital',
  Pluang: 'digital',
}

export const canBuy = (kind) => kind === 'saham' || kind === 'emas' || kind === 'crypto'

/* Isian awal form "Tambah Investasi" untuk pilihan di tab Pasar. */
export function buyPreset(kind, id) {
  if (kind === 'saham') return { type: 'saham', name: id, label: id }
  if (kind === 'emas') return { type: 'emas', subtype: EMAS_BENTUK[id] ?? 'digital', provider: id, label: `Emas ${id}` }
  if (kind === 'crypto') return { type: 'crypto', name: id, label: id }
  return null
}

/* Pencarian gabungan. Emas dicari dari nama merek ("antam") atau kata "emas";
   saham dari kode atau nama perusahaan (searchSaham di saham.js); crypto dari
   kode, nama, atau kata "crypto" (searchCrypto di crypto.js); IHSG dari
   namanya. Kueri kosong tidak menampilkan apa pun. */
export function searchPasar(query, limit = 10) {
  const raw = String(query ?? '').trim()
  const q = raw.toUpperCase()
  if (!q) return { indeks: [], emas: [], saham: [], crypto: [] }
  const emasWord = q.length >= 2 && ('EMAS'.startsWith(q) || 'GOLD'.startsWith(q))
  const emas = EMAS_LIST.filter((p) => emasWord || p.toUpperCase().includes(q))
  const indeks = Object.keys(INDEKS).filter(
    (k) => k.includes(q) || INDEKS[k].name.toUpperCase().includes(q),
  )
  const saham = []
  const prefix = []
  const named = []
  for (const [code, name] of SAHAM_LIST) {
    if (code === q) saham.push([code, name])
    else if (code.startsWith(q)) prefix.push([code, name])
    else if (name.toUpperCase().includes(q)) named.push([code, name])
  }
  return { indeks, emas, saham: [...saham, ...prefix, ...named].slice(0, limit), crypto: searchCrypto(raw, Math.max(limit, 30)) }
}

/* ---------- Pantauan (watchlist) ---------- */

const WATCH_KEY = 'avara:pantau:v1'

export function readWatch() {
  try {
    const v = JSON.parse(localStorage.getItem(WATCH_KEY))
    return Array.isArray(v) ? v.filter((c) => /^[A-Z0-9]{4}$/.test(c)) : []
  } catch {
    return []
  }
}

/* Disimpan di perangkat saja (localStorage), bukan di Supabase: daftar pantau
   tidak mengubah angka apa pun dan tidak perlu migrasi tabel. */
export function useWatchlist() {
  const [list, setList] = useState(readWatch)
  const toggle = useCallback((code) => {
    setList((prev) => {
      const next = prev.includes(code) ? prev.filter((c) => c !== code) : [code, ...prev]
      try { localStorage.setItem(WATCH_KEY, JSON.stringify(next)) } catch { /* penyimpanan penuh */ }
      return next
    })
  }, [])
  return [list, toggle]
}

/* ---------- Posisi yang sudah dimiliki ---------- */

/* Gabungan semua baris aset yang cocok dengan pilihan di Pasar. Saham dan crypto dicocokkan
   dari kode (nama aset = kode), emas dari merek; perhiasan tidak ikut karena
   tidak punya harga pasar. `main` = baris terbesar, dipakai tombol Jual. */
export function positionOf(kind, id, holdings) {
  if (kind !== 'saham' && kind !== 'emas' && kind !== 'crypto') return null
  const rows = holdings.filter((h) => h.qty > 0 && (kind === 'saham' || kind === 'crypto'
    ? h.type === kind && String(h.name ?? '').trim().toUpperCase() === id
    : h.type === 'emas' && !h.jewelry && h.provider === id))
  if (!rows.length) return null
  const qty = rows.reduce((s, h) => s + h.qty, 0)
  const cost = rows.reduce((s, h) => s + h.cost, 0)
  const value = rows.reduce((s, h) => s + h.value, 0)
  const main = [...rows].sort((a, b) => b.value - a.value)[0]
  return {
    qty, cost, value, gain: value - cost,
    avg: qty > 0 ? cost / qty : 0,
    lots: kind === 'saham' ? qty / LOT : null,
    main,
  }
}

/* Himpunan kode yang dipegang, untuk penanda "Dipegang" di daftar. */
export function heldSets(holdings) {
  const saham = new Set()
  const emas = new Set()
  const crypto = new Set()
  for (const h of holdings) {
    if (!(h.qty > 0)) continue
    if (h.type === 'saham') saham.add(String(h.name ?? '').trim().toUpperCase())
    else if (h.type === 'crypto') crypto.add(String(h.name ?? '').trim().toUpperCase())
    else if (h.type === 'emas' && !h.jewelry && h.provider) emas.add(h.provider)
  }
  return { saham, emas, crypto }
}
