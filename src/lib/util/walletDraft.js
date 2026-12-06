/* Membaca isian "Tambah wallet" menjadi daftar wallet: satu kolom teks bisa memuat BANYAK wallet.

   "BCA, OVO 150rb, GoPay; Jago 2jt" → BCA (bank), OVO (e-wallet, saldo 150.000), GoPay (e-wallet),
   Jago (bank, saldo 2.000.000). Pemisah: koma, titik koma, atau baris baru. Jenis dicari otomatis dari
   nama (`walletKind`); pengguna tetap bisa menimpanya per wallet lewat `over`.

   Aturan angka di belakang nama (saldo awal): "150rb", "2jt", "1,5jt", "2.500.000". Angka polos
   baru dianggap saldo bila ≥ 1.000, jadi nama seperti "Tabungan 2" tidak salah baca.

   Murni (tanpa DOM/jaringan): diuji lewat `node tests/test-wallet-draft.mjs`. */

import { walletKind, walletLabel, walletSuggest } from './walletLogo.js'

export const MAX_WALLETS = 20

const UNITS = { rb: 1e3, ribu: 1e3, k: 1e3, jt: 1e6, juta: 1e6 }

/** Kunci perbandingan nama: huruf kecil tanpa spasi/tanda baca ("Shopee Pay" = "ShopeePay"). */
export const walletKey = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

/** "150rb" → 150000, "1,5jt" → 1500000, "2.500.000" → 2500000; selain itu null. */
export function parseSaldo(raw) {
  const m = /^(\d+(?:[.,]\d+)*)\s*(rb|ribu|k|jt|juta)?$/i.exec(String(raw ?? '').trim())
  if (!m) return null
  const unit = m[2]?.toLowerCase()
  if (unit) {
    const n = Number(m[1].replace(',', '.'))
    return Number.isFinite(n) && n > 0 ? Math.round(n * UNITS[unit]) : null
  }
  const n = Number(m[1].replace(/[.,]/g, ''))
  return Number.isFinite(n) && n >= 1000 ? n : null
}

/** Pecah teks menjadi potongan mentah (tanpa yang kosong). */
export const splitParts = (text) => String(text ?? '').split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)

const AMOUNT_TAIL = /^(.*?\S)\s+(?:rp\.?\s*)?(\d[\d.,]*(?:\s*(?:rb|ribu|k|jt|juta))?)$/i

/* "bca" / "OVO" yang diketik seadanya dirapikan ke nama katalog; campuran huruf besar-kecil dibiarkan. */
const tidy = (name) => {
  const label = walletLabel(name)
  return label && (name === name.toLowerCase() || name === name.toUpperCase()) ? label : name
}

/** Satu potongan → { name, opening } atau null bila tak ada huruf sama sekali. */
export function parsePart(part) {
  const text = String(part ?? '').trim()
  let name = text
  let opening = 0
  const m = AMOUNT_TAIL.exec(text)
  if (m) {
    const saldo = parseSaldo(m[2])
    if (saldo != null) { name = m[1].trim(); opening = saldo }
  }
  if (!/\p{L}/u.test(name)) return null
  return { name: tidy(name.replace(/\s+/g, ' ')), opening }
}

/**
 * Teks → daftar wallet yang akan dibuat.
 *   taken  nama wallet yang sudah ada (termasuk arsip)
 *   over   { [kunci]: { kind } } — jenis yang diubah pengguna
 * Tiap entri: { index, raw, name, key, kind, opening, dup } dengan dup = 'ada' (sudah ada),
 * 'dobel' (muncul dua kali di isian ini), atau null. Entri dup tidak dibuat.
 */
export function parseWalletDraft(text, { taken = [], over = {} } = {}) {
  const have = new Set(taken.map(walletKey))
  const seen = new Set()
  const out = []
  splitParts(text).slice(0, MAX_WALLETS).forEach((raw, index) => {
    const p = parsePart(raw)
    if (!p) return
    const key = walletKey(p.name)
    const dup = have.has(key) ? 'ada' : seen.has(key) ? 'dobel' : null
    seen.add(key)
    out.push({ index, raw, name: p.name, key, kind: over[key]?.kind ?? walletKind(p.name), opening: p.opening, dup })
  })
  return out
}

/** Tambah `name` ke isian, atau cabut bila sudah ada (untuk chip populer yang bisa dipilih berkali-kali). */
export function toggleName(text, name) {
  const parts = splitParts(text)
  const key = walletKey(name)
  const at = parts.findIndex((p) => walletKey(parsePart(p)?.name) === key)
  return (at >= 0 ? parts.filter((_, i) => i !== at) : [...parts, name]).join(', ')
}

/** Cabut potongan ke-`index` dari isian. */
export const removePart = (text, index) => splitParts(text).filter((_, i) => i !== index).join(', ')

/** Potongan yang sedang diketik (setelah pemisah terakhir). '' bila isian kosong atau berakhir di pemisah. */
export function activePart(text) {
  const s = String(text ?? '')
  if (/[,;\n]\s*$/.test(s)) return ''
  return s.split(/[,;\n]/).pop().trim()
}

/** Ganti potongan yang sedang diketik dengan `name`, lalu tutup dengan ", " supaya pengguna bisa langsung
 *  mengetik wallet berikutnya. */
export function applySuggestion(text, name) {
  const parts = splitParts(text)
  if (activePart(text)) parts.pop()
  return `${[...parts, name].join(', ')}, `
}

export const SUGGEST_MAX = 5

/**
 * Saran untuk potongan yang sedang diketik: [{ slug, name, kind, ada }].
 *   taken  nama wallet yang sudah ada (termasuk arsip): tetap diusulkan tapi bertanda ada = true
 * Tidak ada saran bila potongan itu sudah memuat saldo (\"OVO 150rb\") atau namanya sudah tertulis
 * di potongan sebelumnya.
 */
export function suggestWallets(text, { taken = [] } = {}) {
  const active = parsePart(activePart(text))
  if (!active || active.opening > 0) return []
  const chosen = new Set(splitParts(text).slice(0, -1).map((p) => walletKey(parsePart(p)?.name)))
  const have = new Set(taken.map(walletKey))
  return walletSuggest(active.name, 20)
    .filter((s) => !chosen.has(walletKey(s.name)))
    .slice(0, SUGGEST_MAX)
    .map((s) => ({ ...s, ada: have.has(walletKey(s.name)) }))
}
