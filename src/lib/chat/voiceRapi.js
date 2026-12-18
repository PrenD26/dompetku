/* Perapi kalimat: Avara AI menulis ulang ucapan jadi kalimat utuh SEBELUM parser lokal, lalu hasilnya
   diingat di perangkat ini supaya ucapan yang sama berikutnya tidak memanggil AI lagi.
   Kalimat lanjutan ("kalau kopi?") diingat bersama pertanyaan sebelumnya, karena artinya
   bergantung pada konteks. */

import { normalizeAsk } from './voiceNorm.js'
import { kategoriPilihan } from '../finance/kategoriSistem.js'

const KEY = (uid) => `avara:rapi:${uid}`
const MAX = 200
const MAX_OUT = 200
const TIMEOUT_MS = 4000
export const CONTEXT_MS = 5 * 60 * 1000

const LEAD = /^(kalau|kalo|klo|gimana|bagaimana|lalu|terus|trus|nah|yang|yg|dan)( |$)/
const REFER = /(^| )(itu|tadi|tersebut|sebelumnya)( |$)|nya( |$)/

export const rapiKey = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}.,]+/gu, ' ')
  .replace(/[.,]+(?= |$)/g, '').replace(/\s+/g, ' ').trim()

const dependent = (key) => LEAD.test(key) || REFER.test(key)

/* Pola baku yang sengaja ketat: satu kata tak dikenal saja sudah cukup untuk diserahkan ke AI. */
const KNOWN = new Set(('transaksi pengeluaran pemasukan belanja pendapatan saldo anggaran budget sisa total berapa jumlah ' +
  'terbesar terakhir terbaru tertinggi termahal paling besar banyak apa kali nominal kategori dompet wallet rekening kekayaan hutang utang piutang ' +
  'tagihan tabungan investasi hari minggu bulan tahun siklus ini lalu kemarin depan dibanding bandingkan tren per saya aku ' +
  'januari februari maret april mei juni juli agustus september oktober november desember').split(' '))
const RECORD = /^(beli|bayar|jajan|isi|gaji|terima) /
const AMOUNT = /(^| )\d+([.,]\d+)*( ?(rb|ribu|k|jt|juta))?( |$)/

function isClear(key, { accounts = [], categories = [] }) {
  const list = key.split(' ')
  if (RECORD.test(key) && AMOUNT.test(key) && list.length <= 5) return true
  const names = new Set([...accounts, ...categories].flatMap((x) => rapiKey(x.name).split(' ')))
  return list.every((w) => KNOWN.has(w) || names.has(w) || /^\d+$/.test(w))
}

/** AI hanya untuk kalimat lanjutan atau yang tidak cocok pola baku; sisanya langsung ke parser. */
export function needsRapi(text, prevQ = '', ctx = {}) {
  /* "transaksiku bulan kemarin" sudah jelas setelah akhiran -ku dibuang: tidak perlu AI. */
  const key = rapiKey(normalizeAsk(text))
  if (!key) return false
  if (dependent(key)) return !!prevQ || key.split(' ').length > 2
  return key.split(' ').length > 2 && !isClear(key, ctx)
}

export function readRapi(uid) {
  try {
    const rows = JSON.parse(localStorage.getItem(KEY(uid)) || '[]')
    return Array.isArray(rows) ? rows.filter((r) => r && r.k && r.out) : []
  } catch { return [] }
}

function store(uid, rows) {
  try { localStorage.setItem(KEY(uid), JSON.stringify(rows.slice(0, MAX))) } catch { /* penuh/privat */ }
}

export function recallRapi(uid, text, prevQ = '') {
  const k = rapiKey(text)
  const ctx = rapiKey(prevQ)
  const rows = readRapi(uid).filter((r) => r.k === k)
  return (rows.find((r) => r.ctx && r.ctx === ctx) ?? rows.find((r) => !r.ctx))?.out ?? null
}

export function saveRapi(uid, text, out, { prevQ = '', usedContext = false } = {}) {
  const k = rapiKey(text)
  if (!k || !out) return
  const needsCtx = usedContext || dependent(k)
  const ctx = needsCtx ? rapiKey(prevQ) : ''
  /* Lanjutan tanpa konteks tidak punya arti tetap: jangan diingat. */
  if (needsCtx && !ctx) return
  store(uid, [{ k, ctx, out, at: Date.now() }, ...readRapi(uid).filter((r) => r.k !== k || r.ctx !== ctx)])
}

export const forgetRapi = (uid, k, ctx = '') => store(uid, readRapi(uid).filter((r) => r.k !== k || r.ctx !== ctx))
export const forgetAllRapi = (uid) => store(uid, [])

const numbers = (s) => String(s ?? '').match(/\d+(?:[.,]\d+)*/g) ?? []

/** Keluaran AI ditolak bila kosong, kepanjangan, mengarang angka, atau menghilangkan angka. */
export function checkRapi(data, text, prevQ = '') {
  const out = typeof data?.text === 'string' ? data.text.replace(/\s+/g, ' ').trim() : ''
  if (!out || out.length > MAX_OUT) return null
  const got = numbers(out)
  const allowed = new Set([...numbers(text), ...numbers(prevQ)])
  if (got.some((n) => !allowed.has(n)) || numbers(text).some((n) => !got.includes(n))) return null
  return { text: out, usedContext: data.uses_context === true }
}

/** Gagal/timeout/keluaran rusak → null, pemanggil memakai kalimat asli. */
export async function askRapi(text, { prevQ = '', accounts = [], categories = [] }, invoke) {
  let timer
  try {
    const data = await Promise.race([
      invoke({
        mode: 'rapikan',
        text,
        previous: prevQ,
        wallets: accounts.filter((a) => !a.archived_at).map((a) => ({ id: a.id, name: a.name })),
        categories: kategoriPilihan(categories).map((c) => ({ id: c.id, name: c.name, kind: c.kind })),
      }),
      new Promise((resolve) => { timer = setTimeout(resolve, TIMEOUT_MS, null) }),
    ])
    return checkRapi(data, text, prevQ)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
