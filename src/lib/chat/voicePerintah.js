/* Pertanyaan suara: perintah membuat kategori, wallet, atau anggaran baru. */

import { findAmount, tokenize } from './voiceCapture.js'
import { words } from './voiceDasar.js'

/* Ucapan yang diawali kata perintah adalah catatan, bukan pertanyaan. Termasuk
   "pindah"/"transfer": "pindah saldo bri ke bca" mengandung kata "saldo" tapi
   artinya transfer, bukan pertanyaan saldo. */
export const COMMAND = /^(?:(?:tolong|coba|ayo|mau|saya|aku|dong|bisa)\s+)*(?:tambah|tambahkan|tambahin|catat|catatkan|catatin|masukkan|masukin|input|inputkan|tulis|tuliskan|buat|buatkan|bikin|pindah|pindahkan|pindahin|transfer|transferkan|tf)\b/
/* "buat kategori kopi" / "tambah kategori langganan streaming". */
export const NEW_CATEGORY = /^(?:(?:tolong|coba|ayo|mau|saya|aku|dong|bisa)\s+)*(?:buat|buatkan|bikin|tambah|tambahkan|tambahin)\s+(?:kategori|label)(?:\s+baru)?\s+(.{2,})$/
/* "buat wallet BCA" / "tambah dompet DANA bank" / "bikin wallet baru OVO". */
export const NEW_WALLET = /^(?:(?:tolong|coba|ayo|mau|saya|aku|dong|bisa)\s+)*(?:buat|buatkan|bikin|tambah|tambahkan|tambahin)\s+(?:wallet|dompet|rekening|akun)(?:\s+baru)?\s+(.{2,})$/
/* "tambah anggaran makan 500 ribu" / "buat anggaran transport 1jt" / "atur batas kopi". */
export const NEW_BUDGET = /^(?:(?:tolong|coba|ayo|mau|saya|aku|dong|bisa)\s+)*(?:buat|buatkan|bikin|tambah|tambahkan|tambahin|atur|pasang|isi)\s+(?:anggaran|batas|budget)(?:\s+(?:untuk|buat|ke|di))?\s+(.{2,})$/
/* Jenis kategori diucapkan bersama nama: "kategori pemasukan hadiah", "kategori hadiah pemasukan". */
const CATEGORY_KIND_WORD = {
  pemasukan: 'pemasukan', pendapatan: 'pemasukan', income: 'pemasukan',
  pengeluaran: 'pengeluaran', expense: 'pengeluaran', belanja: 'pengeluaran',
}
const WALLET_KIND_WORD = {
  tunai: 'tunai', cash: 'tunai',
  bank: 'bank', rekening: 'bank',
  ewallet: 'ewallet', 'e-wallet': 'ewallet', digital: 'ewallet',
}
/** Ambil jenis (pemasukan/pengeluaran) dari sisa ucapan; sisanya jadi nama kategori. */
export function parseCategoryName(rest) {
  const toks = words(rest)
  let kind = null
  const nameParts = []
  for (const w of toks) {
    if (CATEGORY_KIND_WORD[w]) kind = CATEGORY_KIND_WORD[w]
    else nameParts.push(w)
  }
  const name = nameParts.join(' ').trim()
  if (name.length < 2) return null
  return { name, kind: kind || 'pengeluaran' }
}
export function parseWalletName(rest) {
  const toks = words(rest)
  let kind = null
  const nameParts = []
  for (const w of toks) {
    if (WALLET_KIND_WORD[w]) kind = WALLET_KIND_WORD[w]
    else nameParts.push(w)
  }
  const name = nameParts.join(' ').trim()
  return name.length >= 2 ? { name, kind } : null
}
export function parseBudgetSpec(rest) {
  const raw = String(rest ?? '').trim()
  if (raw.length < 2) return null
  const toks = tokenize(raw)
  const amt = findAmount(toks)
  let name = raw
  if (amt) {
    /* Buang token nominal yang dikenali (slice start..end) dari nama kategori. */
    const kept = toks.filter((_, i) => i < amt.start || i >= amt.end)
    name = kept.join(' ').trim()
  }
  name = name.replace(/^(untuk|buat|ke|di)\s+/i, '').trim()
  if (name.length < 2) return null
  return { name, amount: amt ? Math.round(amt.value) : null }
}
