/* Perapi hasil baca struk dengan AI (Edge Function `baca-struk`).

   Scan struk punya DUA jalur, dipilih oleh saklar Avara AI:
   - Avara AI MATI: seluruhnya di HP. OCR lokal → parser lokal (`parseReceipt`) → `enrichReceipt`
     dengan `enabled: false`. Foto tidak pernah meninggalkan perangkat.
   - Avara AI MENYALA: foto (sudah dipotong dan diratakan di HP) dikirim ke `baca-struk` dan dibaca
     Avara AI sepenuhnya (`readReceiptImage`), tanpa OCR lokal. Foto hanya diteruskan ke model, tidak
     disimpan. Bila AI offline, gagal, lambat, atau keluarannya ditolak, layar scan jatuh ke jalur lokal.

   Prinsip utamanya sama dengan seluruh fitur scan: angka yang salah lebih berbahaya daripada tidak
   terbaca. Karena itu keluaran AI tidak pernah dipercaya begitu saja:
   - jalur foto tidak punya teks OCR untuk dicocokkan, jadi angkanya diuji silang: jumlah item (dengan
     pajak, layanan, diskon) harus sama dengan total, atau subtotal + pajak + layanan − diskon = total.
     Cocok → yakin; selisih atau tak ada pembanding → "perlu dicek" dan nominal tetap bisa dikoreksi;
   - total yang tidak terbaca tidak diisikan otomatis (hanya jadi usulan);
   - id kategori divalidasi ke daftar milik pengguna;
   - jalur teks lama (`enrichReceipt` dengan AI menyala, `validateReceipt`) tetap ada untuk klien lama yang
     masih mengirim teks OCR: di sana nominal hanya dipakai bila benar-benar tercetak di teks OCR.

   Salah baca HURUF (mis. "1NDOM1E") di jalur lokal ditangani `fixLetters`; di jalur teks lama kata berkeyakinan
   rendah ditandai ⟨…⟩ supaya AI memperbaikinya dengan konteks. Keduanya hanya menyentuh nama, tidak pernah nominal.

   Murni (tanpa React/DOM/jaringan): pemanggilan Supabase di-inject, jadi bisa diuji lewat
   `node tests/test-receipt-ai.mjs`. */

import { allNumbers } from './ocr.js'
import { fixLetters } from './letters.js'
import { kategoriPilihan } from '../finance/kategoriSistem.js'
import { MAKS_BARANG, ringkasNote } from './isiStruk.js'

const MAX_TEXT = 3000
const MAX_ITEMS = MAKS_BARANG
const MAX_NAME = 40
const MAX_NOTE = 120
const TIMEOUT_MS = 15_000
const IMAGE_TIMEOUT_MS = 50_000
const MAX_IMAGE_CHARS = 3_000_000
const MAX_AMOUNT = 1e10
const DAY = 864e5
const PAYMENTS = new Set(['tunai', 'debit', 'kredit', 'qris', 'transfer', 'ewallet'])

export const PAYMENT_LABEL = {
  tunai: 'Tunai', debit: 'Debit', kredit: 'Kartu kredit', qris: 'QRIS', transfer: 'Transfer', ewallet: 'E-wallet',
}

/* Kategori yang boleh dipilih AI: id, nama, jenis. Yang diarsipkan dan sistem tidak ikut. */
const categoryList = (ctx) => kategoriPilihan(ctx.categories)
  .map((c) => ({ id: c.id, name: c.name, kind: c.kind }))

/** Isi permintaan jalur teks (klien lama): teks OCR dan kategori. Tanpa foto, wallet, atau transaksi. */
export function receiptPayload(text, ctx = {}, today = '') {
  return {
    text: String(text ?? '').trim().slice(0, MAX_TEXT),
    today,
    source: 'scan',
    categories: categoryList(ctx),
  }
}

/** Isi permintaan jalur foto: gambar (data URL JPEG) dan kategori. Tanpa wallet atau transaksi. */
export function receiptImagePayload(image, ctx = {}, today = '') {
  return {
    image: String(image ?? ''),
    today,
    source: 'scan-foto',
    categories: categoryList(ctx),
  }
}

const int = (v) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) && n > 0 && n <= MAX_AMOUNT ? n : null
}

/* "INDOMIE GORENG" → "Indomie Goreng". Nama yang sudah campur huruf dibiarkan. */
const neat = (s, max) => {
  const t = fixLetters(String(s ?? '').replace(/\s+/g, ' ').trim()).slice(0, max)
  if (!/\p{L}/u.test(t)) return ''
  return t === t.toUpperCase()
    ? t.toLowerCase().replace(/(^|[\s/(-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
    : t
}

function validDate(value, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ''))) return ''
  const d = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) return ''
  const now = today ? new Date(`${today}T00:00:00Z`).getTime() : Date.now()
  const t = d.getTime()
  return t >= now - 1095 * DAY && t <= now + 2 * DAY ? value : ''
}

/* Jam "HH:MM" dipakai hanya bila benar-benar tercetak di teks OCR (14:01, 14.01, 14:01:33). */
function validTime(value, text) {
  const m = String(value ?? '').match(/^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/)
  if (!m) return ''
  const printed = new RegExp(`(?<![\\d.:/-])0?${Number(m[1])}\\s*[:.]\\s*${m[2]}(?![\\d])`)
  return printed.test(String(text ?? '')) ? `${m[1]}:${m[2]}` : ''
}

/* Nomor struk hanya bila tercetak persis di teks OCR. */
function validRef(value, text) {
  const v = String(value ?? '').trim()
  if (!/^[A-Za-z0-9][A-Za-z0-9\-/.]{3,29}$/.test(v)) return ''
  return String(text ?? '').replace(/\s+/g, '').toLowerCase().includes(v.toLowerCase()) ? v : ''
}

/* Harga satuan: yang tercetak bila cocok (harga × qty = jumlah), selain itu jumlah ÷ qty bila habis dibagi. */
function unitPrice(price, qty, amount) {
  if (price != null && price * qty === amount) return price
  /* Netto setelah diskon: tetap tampilkan harga satuan tercetak bila masuk akal. */
  if (price != null && price > 0 && qty >= 1 && price * qty >= amount) return price
  return amount % qty === 0 ? amount / qty : null
}

/** Catatan transaksi dari pedagang + item: "Indomaret — Indomie Goreng ×2, Aqua (+3 lainnya)". Maks 120 huruf. */
export function buildNote(merchant, items = [], max = MAX_NOTE) {
  const head = String(merchant ?? '').trim()
  const parts = items.map((i) => (i.qty > 1 ? `${i.name} ×${i.qty}` : i.name))
  let body = ''
  for (let n = parts.length; n > 0; n -= 1) {
    const shown = parts.slice(0, n).join(', ')
    const rest = parts.length - n
    const text = rest > 0 ? `${shown} (+${rest} lainnya)` : shown
    const full = head ? `${head} — ${text}` : text
    if (full.length <= max) { body = full; break }
  }
  if (body) return body
  return (head || parts[0] || '').slice(0, max)
}

/**
 * Validasi keluaran `baca-struk` terhadap teks OCR dan hasil parser lokal.
 * Mengembalikan hasil gabungan yang aman dipakai, atau null bila keluarannya rusak / tak berguna.
 */
export function validateReceipt(out, local = {}, ctx = {}, today = '', text = '') {
  if (!out || typeof out !== 'object' || Array.isArray(out)) return null
  const printed = allNumbers(text)
  const seen = (n) => n != null && printed.has(n)

  const kind = out.kind === 'pemasukan' ? 'pemasukan' : 'pengeluaran'

  /* Item: hanya yang angkanya tercetak (jumlah baris, atau harga satuan × qty). */
  const items = []
  for (const raw of Array.isArray(out.items) ? out.items.slice(0, MAX_ITEMS) : []) {
    const name = neat(raw?.name, MAX_NAME)
    const amount = int(raw?.amount)
    if (!name || amount == null) continue
    const qty = Math.min(9999, Math.max(1, Math.round(Number(raw?.qty)) || 1))
    const price = int(raw?.price)
    /* Diskon per barang: price × qty bisa ≠ amount (netto). Terima bila amount/price tercetak di OCR. */
    const ok = seen(amount) || (price != null && seen(price) && price * qty === amount)
    if (!ok) continue
    items.push({ name, qty, price: unitPrice(price, qty, amount), amount })
  }

  /* AI tidak mengembalikan item yang lolos → pakai item dari parser lokal (angkanya sudah dari teks). */
  const fromLocal = !items.length && Array.isArray(local.items) && local.items.length > 0
  if (fromLocal) {
    for (const it of local.items.slice(0, MAX_ITEMS)) {
      const name = neat(it?.name, MAX_NAME)
      if (!name || !seen(it.amount)) continue
      items.push({ name, qty: it.qty || 1, price: unitPrice(it.price ?? null, it.qty || 1, it.amount), amount: it.amount })
    }
  }

  const extras = {}
  for (const k of ['subtotal', 'tax', 'service', 'discount']) {
    const v = int(out[k])
    if (seen(v)) extras[k] = v
  }

  /* Rincian dianggap cocok bila jumlah item (dengan/tanpa pajak, layanan, diskon) sama dengan total. */
  const aiTotal = seen(int(out.total)) ? int(out.total) : null
  const sum = items.reduce((s, i) => s + i.amount, 0)
  const withExtras = sum + (extras.tax ?? 0) + (extras.service ?? 0) - (extras.discount ?? 0)
  const matches = (total) => items.length > 0 && total != null && (sum === total || withExtras === total)

  let amount = local.amount ?? null
  let confidence = local.confidence ?? 'low'
  if (aiTotal != null) {
    if (amount == null) {
      amount = aiTotal
      confidence = matches(aiTotal) ? 'high' : 'medium'
    } else if (amount === aiTotal) {
      confidence = 'high'
    } else if (confidence !== 'high' && matches(aiTotal)) {
      amount = aiTotal
      confidence = 'medium'
    }
  }

  const candidates = [...(local.candidates ?? [])]
  if (aiTotal != null && !candidates.some((c) => c.value === aiTotal)) {
    candidates.unshift({ value: aiTotal, conf: 100, tier: 2, label: 'Avara AI' })
  }

  const check = !items.length || amount == null
    ? { status: 'none', sum, diff: 0 }
    : matches(amount)
      ? { status: 'match', sum, diff: 0 }
      : { status: 'diff', sum, diff: Math.abs(amount - (withExtras || sum)) }

  const aiMerchant = neat(out.merchant, 42)
  const merchant = aiMerchant || local.merchant || ''
  const address = neat(out.address, 80) || local.address || ''
  const time = local.time || validTime(out.time, text) || null
  const receiptNo = validRef(out.receipt_no, text)
  const payment = PAYMENTS.has(out.payment) ? out.payment : null
  const category = (ctx.categories ?? []).find((c) => c.id === out.category_id && !c.archived_at && !c.sistem && c.kind === kind)
  const cash = payment === 'tunai' ? (ctx.accounts ?? []).find((a) => a.kind === 'tunai' && !a.archived_at) : null

  /* Tanpa satu pun hal berguna dari AI (pedagang lokal tidak dihitung), keluarannya ditolak. */
  if ((fromLocal || !items.length) && aiTotal == null && !aiMerchant && !category && !payment) return null

  return {
    ...local,
    amount,
    confidence,
    candidates: candidates.slice(0, 6),
    date: local.date || validDate(out.date, today) || null,
    time,
    merchant,
    address,
    receiptNo,
    kind,
    items,
    extras,
    payment,
    categoryId: category?.id ?? '',
    accountId: cash?.id ?? '',
    check,
    note: ringkasNote(merchant, items),
    noteLama: buildNote(merchant, items),
  }
}

const withTimeout = (promise, ms) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('timeout')), ms)
  promise.then((v) => { clearTimeout(t); resolve(v) }, (e) => { clearTimeout(t); reject(e) })
})

/**
 * Perkaya hasil parser lokal dengan AI. Tidak pernah melempar: selalu mengembalikan hasil yang bisa dipakai,
 * dengan `ai.status`: 'ok' | 'off' | 'skip' | 'offline' | 'failed' | 'rejected'.
 *   local   hasil `parseReceipt` (atau `readText().parsed`)
 *   text    teks OCR lengkap (polos, untuk validasi angka)
 *   marked  teks yang sama dengan kata ragu ditandai ⟨…⟩ (dikirim ke AI bila ada)
 *   invoke  (body) => Promise<json> — pemanggil Edge Function, di-inject
 */
export async function enrichReceipt(local, { text = '', marked = '', enabled = true, online = true, invoke, ctx = {}, today = '', timeoutMs = TIMEOUT_MS } = {}) {
  /* Tanpa AI, item dari parser lokal tetap dipakai (nama dirapikan, angka sudah tercetak di teks). */
  const localItems = (Array.isArray(local.items) ? local.items : []).map((i) => ({
    name: neat(i.name, MAX_NAME), qty: i.qty || 1, price: unitPrice(i.price ?? null, i.qty || 1, i.amount), amount: i.amount,
  })).filter((i) => i.name)
  const sum = localItems.reduce((s, i) => s + i.amount, 0)
  /* Tanpa AI pajak/layanan tidak diketahui, jadi selisih tidak dianggap salah: hanya "cocok" yang ditandai. */
  const check = localItems.length && local.amount != null && sum === local.amount
    ? { status: 'match', sum, diff: 0 }
    : { status: 'none', sum: 0, diff: 0 }
  const base = {
    ...local,
    items: localItems,
    extras: {},
    check,
    note: localItems.length ? ringkasNote(local.merchant, localItems) : local.note,
    noteLama: localItems.length ? buildNote(local.merchant, localItems) : local.note,
  }
  if (!enabled) return { ...base, ai: { status: 'off' } }
  if (String(text).replace(/\s/g, '').length < 20) return { ...base, ai: { status: 'skip' } }
  if (!online) return { ...base, ai: { status: 'offline' } }
  let out
  try {
    /* AI membaca teks yang kata ragunya ditandai; validasi angka tetap terhadap teks polos `text`. */
    out = await withTimeout(Promise.resolve(invoke(receiptPayload(marked || text, ctx, today))), timeoutMs)
  } catch {
    return { ...base, ai: { status: 'failed' } }
  }
  const merged = validateReceipt(out, local, ctx, today, text)
  if (!merged) return { ...base, ai: { status: 'rejected' } }
  return { ...merged, ai: { status: 'ok' } }
}

/* ---------- Jalur Avara AI penuh: foto → rincian ---------- */

/* Jam "HH:MM" untuk jalur foto: tanpa teks OCR, hanya bentuknya yang diperiksa. */
function clock(value) {
  const m = String(value ?? '').match(/^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/)
  return m ? `${m[1]}:${m[2]}` : ''
}

/**
 * Validasi keluaran `baca-struk` untuk jalur foto. Tidak ada teks OCR sebagai pembanding, jadi angka
 * diuji silang satu sama lain: item (± pajak, layanan, diskon) atau subtotal harus menghasilkan total.
 * Mengembalikan hasil yang aman dipakai, atau null bila tak ada total maupun item (→ jatuh ke jalur lokal).
 */
export function validateVisionReceipt(out, ctx = {}, today = '') {
  if (!out || typeof out !== 'object' || Array.isArray(out) || out.error) return null

  const kind = out.kind === 'pemasukan' ? 'pemasukan' : 'pengeluaran'

  const items = []
  for (const raw of Array.isArray(out.items) ? out.items.slice(0, MAX_ITEMS) : []) {
    const name = neat(raw?.name, MAX_NAME)
    const amount = int(raw?.amount)
    if (!name || amount == null) continue
    const qty = Math.min(9999, Math.max(1, Math.round(Number(raw?.qty)) || 1))
    items.push({ name, qty, price: unitPrice(int(raw?.price), qty, amount), amount })
  }

  const extras = {}
  for (const k of ['subtotal', 'tax', 'service', 'discount']) {
    const v = int(out[k])
    if (v != null) extras[k] = v
  }

  const total = int(out.total)
  const sum = items.reduce((s, i) => s + i.amount, 0)
  const adjust = (extras.tax ?? 0) + (extras.service ?? 0) - (extras.discount ?? 0)
  const withExtras = sum + adjust
  const itemsMatch = (t) => items.length > 0 && t != null && (sum === t || withExtras === t)
  const subtotalMatch = (t) => extras.subtotal != null && t != null && extras.subtotal + adjust === t
  const verified = itemsMatch(total) || subtotalMatch(total)

  if (total == null && !items.length) return null

  /* Total tak terbaca tidak diisikan sendiri; jumlah item hanya jadi usulan yang dipilih pengguna. */
  const candidates = total == null && sum > 0 ? [{ value: sum, conf: 60, tier: 2, label: 'Jumlah item' }] : []

  const check = !items.length || total == null
    ? { status: 'none', sum, diff: 0 }
    : itemsMatch(total)
      ? { status: 'match', sum, diff: 0 }
      : { status: 'diff', sum, diff: Math.abs(total - (withExtras || sum)) }

  const merchant = neat(out.merchant, 42)
  const payment = PAYMENTS.has(out.payment) ? out.payment : null
  const category = (ctx.categories ?? []).find((c) => c.id === out.category_id && !c.archived_at && !c.sistem && c.kind === kind)
  const cash = payment === 'tunai' ? (ctx.accounts ?? []).find((a) => a.kind === 'tunai' && !a.archived_at) : null
  const ref = String(out.receipt_no ?? '').trim()

  return {
    amount: total,
    confidence: total == null ? 'low' : verified ? 'high' : 'medium',
    candidates,
    date: validDate(out.date, today) || null,
    time: clock(out.time) || null,
    merchant,
    address: neat(out.address, 80),
    receiptNo: /^[A-Za-z0-9][A-Za-z0-9\-/.]{3,29}$/.test(ref) ? ref : '',
    kind,
    items,
    extras,
    payment,
    categoryId: category?.id ?? '',
    accountId: cash?.id ?? '',
    check,
    note: ringkasNote(merchant, items),
    noteLama: buildNote(merchant, items),
    ai: { status: 'ok', mode: 'vision' },
  }
}

/**
 * Baca foto struk sepenuhnya dengan Avara AI. Tidak pernah melempar. Mengembalikan
 * `{ result, status, detail? }`: `result` hasil yang lolos validasi, atau null dengan `status`
 * 'skip' | 'offline' | 'failed' | 'rejected' supaya pemanggil jatuh ke jalur lokal; `detail` memuat
 * alasan singkat (kode galat dari fungsi, atau isi keluaran yang ditolak) untuk ditampilkan.
 *   image   data URL JPEG/PNG/WEBP (foto yang sudah dipotong dan diratakan di HP)
 *   invoke  (body) => Promise<json> — pemanggil Edge Function, di-inject
 */
export async function readReceiptImage(image, { online = true, invoke, ctx = {}, today = '', timeoutMs = IMAGE_TIMEOUT_MS } = {}) {
  const url = String(image ?? '')
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(url) || url.length > MAX_IMAGE_CHARS || typeof invoke !== 'function') {
    return { result: null, status: 'skip' }
  }
  if (!online) return { result: null, status: 'offline' }
  let out
  try {
    out = await withTimeout(Promise.resolve(invoke(receiptImagePayload(url, ctx, today))), timeoutMs)
  } catch (e) {
    return { result: null, status: 'failed', detail: String(e?.message ?? e).slice(0, 160) }
  }
  const result = validateVisionReceipt(out, ctx, today)
  if (result) return { result, status: 'ok' }
  /* `detail` menunjukkan apa yang sebenarnya dikembalikan, supaya penyebab penolakan bisa dilihat di layar. */
  const detail = out && typeof out === 'object'
    ? String(out.error ?? `tanpa total dan item (kunci: ${Object.keys(out).slice(0, 8).join(',') || '-'})`).slice(0, 160)
    : 'bukan JSON'
  return { result: null, status: 'rejected', detail }
}
