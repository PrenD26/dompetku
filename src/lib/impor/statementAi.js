/* Avara AI untuk impor e-statement (Edge Function `baca-statement`).

   Dua tugas, keduanya opsional dan tidak pernah memblokir impor:

   1. IDENTIFIKASI WALLET — dari kepala dokumen (nama bank/e-wallet di judul statement) ditebak wallet-nya,
      jadi pengguna baru tidak perlu membuat wallet dulu: wallet yang belum ada dibuat otomatis saat
      menyimpan. Urutan: pencocokan lokal ke katalog logo (tanpa AI), baru AI bila lokal tidak menemukan.
   2. MERAPIKAN BARIS — keterangan bank yang berantakan ("TRSF E-BANKING DB 0112/FTSCY/WS95051
      TOKOPEDIA") dijadikan ringkas ("Tokopedia"), dan kategori diisi untuk baris yang belum punya.

   Prinsip yang sama dengan scan struk: keluaran AI tidak dipercaya begitu saja.
   - Yang dikirim hanya teks: kepala dokumen (deretan angka panjang disamarkan) dan keterangan per baris
     bersama tanggal, nominal, arah. Berkas dan nomor rekening tidak pernah dikirim.
   - Nominal, tanggal, dan jenis baris TIDAK PERNAH diubah oleh AI. Yang boleh berubah hanya keterangan
     dan kategori.
   - Keterangan baru ditolak bila memuat angka yang tidak ada di keterangan asli, atau bila kata-katanya
     tidak bisa ditelusuri ke keterangan asli.
   - Nama wallet dari AI hanya dipakai bila benar-benar tertulis di kepala dokumen.
   - id kategori divalidasi ke daftar milik pengguna dan harus sejenis dengan barisnya.
   - AI mati, offline, lambat, atau keluarannya ditolak → baris dipakai apa adanya.

   Murni (tanpa React/DOM/jaringan): pemanggilan Supabase di-inject, jadi bisa diuji lewat
   `node tests/test-statement-ai.mjs`. */

import { walletKind, walletLabel, walletAliasLabel } from '../util/walletLogo.js'
import { walletKey } from '../util/walletDraft.js'
import { kategoriPilihan } from '../finance/kategoriSistem.js'

export const MAX_HEAD = 1200
export const CHUNK = 60
export const MAX_ROWS = 300
const MAX_NOTE = 120
const TIMEOUT_MS = 20_000
const TOTAL_MS = 45_000
const KINDS = new Set(['bank', 'ewallet'])

/* Deretan 8+ angka (nomor rekening, kartu, telepon) disamarkan: ••••1234. Titik/spasi/strip di dalam deretan
   ikut diperhitungkan supaya "1234-5678-9012" juga tertangkap, tetapi nominal berformat (1.234.567) tidak. */
export function maskDigits(text) {
  return String(text ?? '').replace(/\d[\d -]{6,}\d/g, (m) => {
    const digits = m.replace(/\D/g, '')
    return digits.length >= 8 ? `••••${digits.slice(-4)}` : m
  })
}

/** Kepala dokumen yang aman dikirim: baris teks digabung, deretan angka panjang disamarkan, dipotong. */
export function headText(lines = []) {
  const joined = lines.map((l) => String(l ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n')
  return maskDigits(joined).slice(0, MAX_HEAD)
}

const squash = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

/* "SeaBank", "Sea Bank", "BCA", "Bank Jago": kandidat 1–3 kata berurutan per baris. */
function* candidates(text) {
  const lines = String(text ?? '').split(/\n+/)
  for (let li = 0; li < lines.length; li++) {
    const toks = lines[li].match(/[\p{L}\p{N}]+/gu) ?? []
    for (let i = 0; i < toks.length; i++) {
      for (let n = 1; n <= 3 && i + n <= toks.length; n++) {
        yield { text: toks.slice(i, i + n).join(' '), single: n === 1, raw: toks[i], line: li, at: i }
      }
    }
  }
}

/**
 * Wallet dari kepala dokumen, tanpa AI: nama pertama (menurut urutan baca) yang persis cocok dengan katalog
 * bank/e-wallet. Kata tunggal yang seluruhnya huruf kecil diabaikan ("sumber dana" bukan e-wallet DANA).
 * Mengembalikan { name, kind, source:'lokal' } atau null.
 */
export function detectWalletLocal(text) {
  for (const c of candidates(text)) {
    if (c.single && c.raw === c.raw.toLowerCase() && /\p{L}/u.test(c.raw)) continue
    const label = walletLabel(c.text) || walletAliasLabel(c.text)
    if (label) return { name: label, kind: walletKind(label), source: 'lokal' }
  }
  return null
}

/**
 * Wallet dari baris badan hukum di kaki halaman ("PT Krom Bank Indonesia Tbk …"), untuk statement yang nama
 * banknya hanya berupa logo sehingga tidak ada di kepala dokumen. `pages` = potongan teks per halaman.
 */
export function detectWalletFromLegal(pages = []) {
  const seen = new Set()
  for (const items of pages) {
    for (const it of items || []) {
      const s = String(it?.str ?? '')
      if (!/^PT\s+[A-Z]/.test(s) || seen.has(s)) continue
      seen.add(s)
      const found = detectWalletLocal(s)
      if (found) return found
      if (seen.size >= 8) return null
    }
  }
  return null
}

/** Wallet yang sudah ada dan cocok dengan `name` (nama sama, atau salah satunya memuat yang lain, min. 3 huruf). */
export function matchWallet(accounts = [], name = '') {
  const k = walletKey(name)
  if (!k) return null
  const exact = accounts.find((a) => walletKey(a.name) === k)
  if (exact) return exact
  if (k.length < 3) return null
  return accounts.find((a) => {
    const ak = walletKey(a.name)
    return ak.length >= 3 && (ak.includes(k) || k.includes(ak))
  }) || null
}

const neat = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()

/** Isi permintaan `identify`: hanya kepala dokumen yang sudah disamarkan. */
export function identifyPayload(head) {
  return { mode: 'identify', text: headText(String(head ?? '').split('\n')) }
}

/** Validasi keluaran `identify`: nama harus benar-benar tertulis di kepala dokumen. */
export function validateIdentity(out, head = '') {
  if (!out || typeof out !== 'object' || Array.isArray(out)) return null
  const name = neat(out.wallet).slice(0, 30)
  if (name.length < 2 || !/\p{L}/u.test(name)) return null
  const k = squash(name)
  if (k.length < 2 || !squash(head).includes(k)) return null
  const label = walletLabel(name)
  const kind = KINDS.has(out.kind) ? out.kind : walletKind(label || name)
  return { name: label || name, kind, source: 'ai' }
}

const withTimeout = (p, ms) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('timeout')), ms)
  Promise.resolve(p).then((v) => { clearTimeout(t); resolve(v) }, (e) => { clearTimeout(t); reject(e) })
})

/**
 * Menebak wallet dari kepala dokumen. Lokal dulu (cepat, tanpa AI); AI hanya bila lokal tidak menemukan dan
 * saklar Avara AI menyala. Tidak pernah melempar galat: gagal → null.
 */
export async function identifyWallet(head, { enabled = true, online = true, invoke, timeoutMs = 8000 } = {}) {
  const local = detectWalletLocal(head)
  if (local) return local
  if (!enabled || !online || typeof invoke !== 'function' || !String(head ?? '').trim()) return null
  try {
    const out = await withTimeout(invoke(identifyPayload(head)), timeoutMs)
    return validateIdentity(out, head)
  } catch {
    return null
  }
}

/* ---------------- Merapikan baris ---------------- */

const words = (s) => String(s ?? '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []

/** Keterangan baru dari AI, atau '' bila tidak aman dipakai. */
export function safeNote(next, raw) {
  const t = neat(next).slice(0, MAX_NOTE)
  if (t.length < 2 || !/\p{L}/u.test(t)) return ''
  const old = words(raw)
  const oldSet = new Set(old)
  const nw = words(t)
  if (!nw.length) return ''
  /* Tidak boleh ada angka baru. */
  for (const w of nw) if (/^\d+$/.test(w) && !oldSet.has(w)) return ''
  /* Setidaknya separuh kata harus bisa ditelusuri ke keterangan asli (termasuk singkatan/gabungan). */
  const joined = old.join(' ')
  const squashed = old.join('')
  const traced = nw.filter((w) => (
    w.length < 3 || joined.includes(w) || squashed.includes(w)
    || old.some((o) => o.length >= 3 && (w.startsWith(o.slice(0, 4)) || o.startsWith(w.slice(0, 4))))
  )).length
  return traced / nw.length >= 0.5 ? t : ''
}

/** Satu paket baris untuk AI: indeks, tanggal, nominal, arah, keterangan (angka panjang disamarkan). */
export function enrichPayload(rows, categories = [], today = '') {
  return {
    mode: 'rapikan',
    today,
    categories: kategoriPilihan(categories).map((c) => ({ id: c.id, name: c.name, kind: c.kind })),
    items: rows.map((r, i) => ({
      i,
      d: r.date || null,
      a: Math.round(Number(r.amount) || 0),
      k: r.kind === 'pemasukan' ? 'in' : 'out',
      n: maskDigits(r.note || '').slice(0, MAX_NOTE),
    })),
  }
}

/**
 * Validasi keluaran `rapikan` untuk satu paket. Hasil: Map indeks → { note?, category_id? }.
 * Nominal, tanggal, dan jenis tidak pernah dibaca dari keluaran AI.
 */
export function validateEnrich(out, rows, categories = []) {
  const res = new Map()
  const list = Array.isArray(out?.items) ? out.items : null
  if (!list) return res
  const cats = new Map(kategoriPilihan(categories).map((c) => [c.id, c]))
  for (const it of list) {
    const i = Number(it?.i)
    if (!Number.isInteger(i) || i < 0 || i >= rows.length || res.has(i)) continue
    const row = rows[i]
    const entry = {}
    const note = safeNote(it.note, row.note)
    if (note && note !== neat(row.note)) entry.note = note
    const cat = typeof it.category_id === 'string' ? cats.get(it.category_id) : null
    if (cat && cat.kind === row.kind) entry.category_id = cat.id
    if (entry.note || entry.category_id) res.set(i, entry)
  }
  return res
}

/* Baris yang layak dirapikan: akan disimpan sebagai transaksi biasa (bukan duplikat/pasangan transfer). */
const eligible = (r) => Boolean(
  r && r.include !== false && !r.pair && !r.pairedInto && r.note && String(r.note).trim() && r.kind !== 'transfer'
)

/**
 * Merapikan keterangan dan mengisi kategori kosong. Mengembalikan { rows, noted, categorized, skipped, failed }.
 * Keterangan asli disimpan di `rawNote` supaya bisa dikembalikan. Kategori hanya DIISI bila barisnya belum
 * punya kategori (kolom kategori berkas dan aturan dari riwayat tetap menang).
 */
export async function enrichRows(rows, {
  categories = [], enabled = true, online = true, invoke, today = '',
  chunk = CHUNK, maxRows = MAX_ROWS, timeoutMs = TIMEOUT_MS, totalMs = TOTAL_MS, onProgress,
  onChunk, shouldStop,
} = {}) {
  const base = { rows, noted: 0, categorized: 0, skipped: 0, failed: false }
  if (!enabled || !online || typeof invoke !== 'function' || !Array.isArray(rows) || !rows.length) return base

  const idx = []
  rows.forEach((r, i) => { if (eligible(r)) idx.push(i) })
  const take = idx.slice(0, maxRows)
  const skipped = idx.length - take.length
  if (!take.length) return { ...base, skipped }

  const next = rows.map((r) => ({ ...r }))
  let noted = 0
  let categorized = 0
  let failed = false
  const started = Date.now()

  /* `onChunk(patches, { done, all })` dipanggil sesudah tiap paket, termasuk paket yang gagal (patches kosong),
     supaya pemanggil bisa menerapkan hasil sedikit demi sedikit. `patches` = [{ i, note?, category_id? }] dengan
     `i` indeks di `rows` masukan. `shouldStop()` bernilai benar = berhenti sebelum paket berikutnya. */
  for (let s = 0; s < take.length; s += chunk) {
    if (shouldStop?.()) break
    if (Date.now() - started > totalMs) { failed = true; break }
    const part = take.slice(s, s + chunk)
    const slice = part.map((i) => rows[i])
    onProgress?.(Math.min(s + chunk, take.length), take.length)
    let out
    try {
      out = await withTimeout(invoke(enrichPayload(slice, categories, today)), timeoutMs)
    } catch {
      failed = true
      onChunk?.([], { done: Math.min(s + chunk, take.length), all: take.length })
      continue
    }
    const ok = validateEnrich(out, slice, categories)
    const patches = []
    for (const [k, e] of ok) {
      const at = part[k]
      const r = next[at]
      const p = { i: at }
      if (e.note) {
        next[at] = { ...r, rawNote: r.note, note: e.note, noteAi: true }
        p.note = e.note
        noted++
      }
      if (e.category_id && !next[at].category_id) {
        next[at] = { ...next[at], category_id: e.category_id, categoryGuessed: true, categoryAi: true }
        p.category_id = e.category_id
        categorized++
      }
      if (p.note || p.category_id) patches.push(p)
    }
    onChunk?.(patches, { done: Math.min(s + chunk, take.length), all: take.length })
  }
  return { rows: next, noted, categorized, skipped, failed }
}

/** Mengembalikan keterangan asli dan membuang kategori hasil AI (kategori yang diubah pengguna tetap). */
export function revertAi(rows) {
  return rows.map((r) => {
    if (!r.noteAi && !r.categoryAi) return r
    const out = { ...r }
    if (r.noteAi) { out.note = r.rawNote ?? r.note; out.noteAi = false; delete out.rawNote }
    if (r.categoryAi && r.categoryGuessed) { out.category_id = ''; out.categoryGuessed = false }
    out.categoryAi = false
    return out
  })
}
