/* Penerjemah ucapan berantakan → isian transaksi, lewat Edge Function `paham`. Parser lokal tetap jalur pertama; ini hanya cadangan saat ucapan
   tidak dikenali tetapi jelas menyebut nominal.

   Fungsi ini TIDAK menyimpan apa pun dan tidak menjawab pertanyaan umum:
   keluarannya selalu prefill untuk form yang sudah ada, dan id wallet/kategori
   divalidasi ulang terhadap daftar milik pengguna. Nama atau angka yang tidak
   masuk akal dibuang, bukan dipakai.

   Murni (tanpa React/DOM/jaringan): pemanggilan Supabase di-inject, jadi bisa
   diuji lewat `node tests/test-voice-niat.mjs`. */

import { findDatePhrase } from '../finance/cariTanggal.js'
import { kategoriPilihan } from '../finance/kategoriSistem.js'
import { dayFromSpec, findAmount, tokenize } from './voiceCapture.js'
import { parseDebtVoice } from './voiceDebt.js'

export const NIAT_HINT = 'Diisi dari ucapan (AI). Periksa dulu sebelum menyimpan.'

const MAX_TEXT = 400
const MIN_AMOUNT = 100
const MAX_AMOUNT = 1_000_000_000
const MAX_CONTACT = 60
const MAX_NOTE = 120
const KINDS = new Set(['pengeluaran', 'pemasukan', 'transfer'])
const DEBT_TYPES = new Set(['hutang', 'piutang'])
const WALLET_KINDS = new Set(['tunai', 'bank', 'ewallet'])
const SEARCH_LEAD = /^(cari|carikan|cariin|lihat|lihatkan|tampilkan|tampilin|tunjukkan|tunjukin|buka|cek)\b/i
/* Perintah buat data (kategori/wallet/anggaran) — AI boleh dipanggil tanpa nominal. */
const CREATE_LEAD = /^(?:(?:tolong|coba|ayo|mau|saya|aku|dong|bisa)\s+)*(?:buat|buatkan|bikin|tambah|tambahkan|tambahin|atur|pasang|isi)\s+(?:kategori|label|wallet|dompet|rekening|akun|anggaran|batas|budget)\b/i
/* Perintah catat/tambah tanpa nominal: tetap ke AI supaya form terbuka (user isi angka manual). */
const RECORD_LEAD = /^(?:(?:tolong|coba|ayo|mau|saya|aku|dong|bisa)\s+)*(?:catat|catatkan|catatin|tambah|tambahkan|tambahin|tulis|tuliskan|input|inputkan|masukkan|masukin)\b/i
/* Pindah/transfer antar wallet, boleh tanpa nominal dulu. */
const TRANSFER_CUE = /\b(?:pindah(?:kan|in)?|transfer(?:kan)?|\btf\b|mindah(?:in)?)\b/i

/* Kata hutang/piutang: pelunasan atau catatan hutang boleh tanpa nominal ("lunasi hutang budi"). */
const DEBT_CUE = /\b(?:hutang|utang|piutang|ngutang|minjam|pinjam|pinjem|pinjamin|lunas|lunasi|melunasi|cicil)/i

/** Ucapan layak dicoba ke AI (dipanggil SETELAH semua jalur lokal gagal): hasil lokal berupa
 *  pencarian dan bukan perintah cari yang jelas, lalu salah satu:
 *   - ada nominal,
 *   - perintah catat/tambah (dengan atau tanpa nominal),
 *   - perintah buat kategori/wallet/anggaran,
 *   - pindah/transfer,
 *   - kalimat hutang/piutang minimal 3 kata.
 *  Selain itu tetap pencarian biasa, jadi ucapan seperti "kopi" tidak memakai token.
 *  `wake` (pengguna menyebut "Hai Avara") melonggarkan semuanya: nominal tak wajib. */
export function needsNiat(text, result, { wake = false } = {}) {
  const raw = String(text ?? '').trim()
  if (!raw || raw.length > MAX_TEXT || result?.kind !== 'search') return false
  if (SEARCH_LEAD.test(raw) || !/[a-z]/i.test(raw)) return false
  if (CREATE_LEAD.test(raw) || RECORD_LEAD.test(raw)) return true
  if (TRANSFER_CUE.test(raw) && raw.split(/\s+/).length >= 2) return true
  if (wake || findAmount(tokenize(raw)) !== null) return true
  return DEBT_CUE.test(raw) && raw.split(/\s+/).length >= 3
}

/** Titik pemisah ribuan ("9.000", "1.500.000") ditulis tanpa titik sebelum dikirim, supaya model
 *  tidak membacanya sebagai desimal (9.000 → 9). "1.5" dan "2,5 juta" tidak disentuh. */
export const plainThousands = (text) =>
  String(text ?? '').replace(/\d{1,3}(?:\.\d{3})+(?!\d)/g, (m) => m.replace(/\./g, ''))

/** Isi permintaan ke Edge Function. Hanya nama+id yang dikirim, bukan transaksi. */
export function niatPayload(text, ctx = {}, today = '') {
  return {
    text: plainThousands(String(text ?? '').trim()).slice(0, MAX_TEXT),
    today,
    source: 'voice',
    wallets: (ctx.accounts ?? [])
      .filter((a) => !a.archived_at)
      .map((a) => ({ id: a.id, name: a.name, kind: a.kind })),
    categories: kategoriPilihan(ctx.categories)
      .map((c) => ({ id: c.id, name: c.name, kind: c.kind })),
  }
}

const cleanNote = (value) =>
  String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NOTE)

const cleanContact = (value) => {
  const s = String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_CONTACT)
  return /[a-z]/i.test(s) ? s : ''
}

const roundAmount = (value) => {
  const n = Math.round(Number(value))
  return Number.isFinite(n) && n >= MIN_AMOUNT && n <= MAX_AMOUNT ? n : null
}

/* Nominal keluaran AI yang tidak masuk akal (mis. 9 dari "9.000") diganti nominal yang dibaca
   parser lokal dari ucapan yang sama. Nominal AI yang masuk akal tetap dipakai apa adanya. */
const amountOf = (value, heard) => {
  const ai = roundAmount(value)
  if (ai != null) return ai
  const local = findAmount(tokenize(String(heard ?? '')))
  return local ? roundAmount(local.value) : null
}

function resolveDate(phrase, today) {
  if (!phrase) return ''
  const hit = findDatePhrase(tokenize(String(phrase)), today)
  if (!hit) return ''
  const day = dayFromSpec(hit.spec, today)
  return day && day !== today ? day : ''
}

function findWallet(id, accounts) {
  if (!id) return null
  const live = (accounts ?? []).filter((a) => !a.archived_at)
  return live.find((a) => a.id === id) ?? null
}

function findCategory(id, kind, categories) {
  if (!id) return null
  return (categories ?? []).find((c) => c.id === id && !c.archived_at && !c.sistem && c.kind === kind) ?? null
}

/**
 * Validasi keluaran `paham` → hasil yang aman dipakai Dashboard:
 *   { kind: 'catat', niat: true, prefill }
 *   { kind: 'debtCreate', type, contact, amount, walletId, note }
 *   { kind: 'debtPay', debt, amount, walletId }
 *   { kind: 'newCategory', name, categoryKind }
 *   { kind: 'newWallet', name, walletKind }
 *   { kind: 'newBudget', name, amount }
 *   { kind: 'unsupported' }
 *   null  (keluaran rusak/tidak masuk akal — pemanggil kembali ke pencarian)
 *
 * `debtPay` memakai `parseDebtVoice` lagi supaya aturan "harus cocok dengan
 * catatan aktif, tidak menebak" tidak ditulis dua kali.
 */
export function validateNiat(out, ctx = {}, today = '', heard = '') {
  if (!out || typeof out !== 'object') return null
  const intent = String(out.intent ?? '')

  if (intent === 'unsupported') return { kind: 'unsupported' }

  if (intent === 'transaction.create') {
    const kind = KINDS.has(out.kind) ? out.kind : null
    if (!kind) return null
    /* Nominal boleh kosong: perintah "catat makan siang" membuka form tanpa angka. */
    const amount = amountOf(out.amount, heard)

    const wallet = findWallet(out.wallet_id, ctx.accounts)
    const to = kind === 'transfer' ? findWallet(out.to_wallet_id, ctx.accounts) : null
    if (kind === 'transfer' && (!wallet || !to || wallet.id === to.id)) return null

    const category = kind === 'transfer' ? null : findCategory(out.category_id, kind, ctx.categories)
    const note = cleanNote(out.note)
    const date = resolveDate(out.date_phrase, today)

    return {
      kind: 'catat',
      niat: true,
      prefill: {
        kind,
        accountId: wallet?.id ?? '',
        toId: to?.id ?? '',
        categoryId: category?.id ?? '',
        ...(amount != null ? { amount } : {}),
        note,
        ...(date ? { date } : {}),
        hint: `Dari ucapan: "${String(heard).trim()}". ${NIAT_HINT}`,
        heard: String(heard).trim().slice(0, 120),
        toast: amount != null ? 'Dipahami Avara AI. Cek dulu.' : 'Form dibuka dari ucapan. Isi nominalnya.',
      },
    }
  }

  if (intent === 'debt.create') {
    const type = DEBT_TYPES.has(out.debt_type) ? out.debt_type : null
    const amount = amountOf(out.amount, heard)
    const contact = cleanContact(out.contact)
    if (!type || !contact || amount == null) return null
    return {
      kind: 'debtCreate',
      type,
      contact,
      amount,
      walletId: findWallet(out.wallet_id, ctx.accounts)?.id ?? null,
      note: cleanNote(out.note),
    }
  }

  if (intent === 'debt.pay') {
    const contact = cleanContact(out.contact)
    if (!contact) return null
    const type = DEBT_TYPES.has(out.debt_type) ? out.debt_type : ''
    /* Tanpa nominal = lunasi penuh, jadi nominal yang disebut tetapi tak masuk akal tidak boleh
       diam-diam berubah jadi pelunasan penuh: perbaiki dari ucapan, atau tolak. */
    const said = out.amount !== null && out.amount !== undefined && out.amount !== ''
    const amount = said ? amountOf(out.amount, heard) : null
    if (said && amount == null) return null
    const line = amount == null
      ? `lunasi ${type} ${contact}`
      : `bayar ${type} ${contact} ${amount}`
    return parseDebtVoice(line, ctx)
  }

  if (intent === 'category.create') {
    const name = cleanNote(out.name || out.note).slice(0, 40)
    if (name.length < 2) return null
    const categoryKind = out.kind === 'pemasukan' ? 'pemasukan' : 'pengeluaran'
    return { kind: 'newCategory', name, categoryKind, niat: true }
  }

  if (intent === 'wallet.create') {
    const name = cleanNote(out.name || out.note).slice(0, 40)
    if (name.length < 2) return null
    const walletKind = WALLET_KINDS.has(out.wallet_kind) ? out.wallet_kind : null
    return { kind: 'newWallet', name, walletKind, niat: true }
  }

  if (intent === 'budget.set') {
    const name = cleanNote(out.name || out.category_name || out.note).slice(0, 40)
    if (name.length < 2) return null
    const amount = out.amount != null && out.amount !== '' ? amountOf(out.amount, heard) : null
    return { kind: 'newBudget', name, amount, niat: true }
  }

  return null
}

/** Panggil Edge Function lewat `invoke(payload)`. Gagal/timeout/rusak → null,
 *  sehingga pemanggil melanjutkan perilaku lama (buka pencarian). */
export async function askNiat(text, ctx = {}, today = '', invoke) {
  if (typeof invoke !== 'function') return null
  let out
  try {
    out = await invoke(niatPayload(text, ctx, today))
  } catch {
    return null
  }
  return validateNiat(out, ctx, today, text)
}
