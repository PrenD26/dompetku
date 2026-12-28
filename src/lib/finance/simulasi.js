/* "Aman gak kalau beli ini?": dampak satu belanja di luar rencana terhadap jatah harian dan perkiraan saldo.
   Murni (tanpa React/DOM/jaringan): diuji lewat `node tests/test-fitur-baru.mjs`. */
import { parseAmount } from '../../../supabase/functions/_shared/chat/parse.js'

const num = (v) => Number(v) || 0
const AMOUNT = /(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(ribu|rb|juta|jt|k)?(?![a-z0-9])/gi
const TANYA = /\b(?:(?:aman|boleh|cukup|bisa)\s*(?:gak|ga|nggak|ngga|enggak|tidak|kah|kalau|kalo)\b|(?:sanggup|mampu)\s+(?:gak\s+|ga\s+)?beli\b)/i

/** "beli sepatu 600rb" -> { amount: 600000, name: 'sepatu' } | null. Nominal terbesar yang dipakai. */
export function parseBelanja(text) {
  const s = String(text ?? '').toLowerCase()
  let best = null
  for (const m of s.matchAll(AMOUNT)) {
    const amount = parseAmount(m[1] + (m[2] ?? ''))
    if (amount > 0 && (!best || amount > best.amount)) best = { amount, raw: m[0] }
  }
  if (!best) return null
  const name = s.replace(best.raw, ' ')
    .replace(/\b(aman|boleh|cukup|bisa|sanggup|mampu|gak|ga|nggak|ngga|enggak|tidak|kah|kalau|kalo|beli|aku|saya|mau|harga|seharga|ya|sih|dong|nih)\b/g, ' ')
    .replace(/[?!.,]+/g, ' ').replace(/\s+/g, ' ').trim()
  return { amount: best.amount, name }
}

/** Kalimat ini PERTANYAAN (bukan catatan belanja)? Hasilnya seperti `parseBelanja`, atau null. */
export const simulasiSpec = (text) => (TANYA.test(String(text ?? '')) && /\bbeli\b/i.test(String(text)) ? parseBelanja(text) : null)

export function simulasi({ amount, total = 0, safe = null, cashflow = null } = {}) {
  const harga = num(amount)
  const cash = cashflow?.enough ? cashflow : null
  const jatah = safe
    ? { days: safe.days, before: safe.perDay, after: Math.floor(Math.max(0, safe.left - harga) / safe.days) }
    : null
  const akhir = cash ? { before: cash.endTypical, after: cash.endTypical - harga } : null
  const low = (cash ? cash.low : num(total)) - harga
  let verdict = 'aman'
  if (harga > num(total)) verdict = 'kurang'
  else if (low < 0) verdict = 'tunda'
  else if ((safe && safe.left - harga < 0) || low < num(total) * 0.15) verdict = 'ketat'
  const [title, detail] = {
    kurang: ['Uangnya belum cukup', 'Harganya lebih besar daripada saldo yang kamu pegang.'],
    tunda: ['Sebaiknya tunda dulu', 'Saldo diperkirakan minus sebelum akhir siklus.'],
    ketat: ['Bisa, tapi jadi ketat', 'Belanja harian perlu ditahan sampai akhir siklus.'],
    aman: ['Aman', cash ? 'Perkiraan saldo masih cukup sampai akhir siklus.' : 'Saldo masih cukup.'],
  }[verdict]
  return { amount: harga, verdict, title, detail, jatah, akhir, sisaSaldo: num(total) - harga }
}
