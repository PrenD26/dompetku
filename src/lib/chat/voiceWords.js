/* Memahami kalimat bebas di HP dengan belajar PERAN tiap kata, bukan menghafal kalimat.

   Parser perintah ("catat pengeluaran ...") sudah pintar membaca nominal, tanggal, wallet, dan
   catatan. Satu-satunya yang membuat kalimat seperti "aku beli kopi di Ferosa pakai BCA 12 ribu"
   butuh AI adalah penentuan JENIS (pengeluaran/pemasukan) dan, bila bisa, kategorinya. Modul ini
   menentukan keduanya dari tiga sumber, lalu menyerahkan sisanya ke parser biasa:

   1. Kata kunci bawaan  : beli, bayar, habis, jajan → pengeluaran; gaji, terima, bonus → pemasukan.
   2. Kebiasaanmu        : kata yang berulang kali kamu simpan sebagai pengeluaran/pemasukan, dan
                           kata → kategori milikmu (bensin → Transportasi) sejak simpanan pertama.
   3. Kosakata bersama   : pasangan kata → kategori yang disepakati banyak pengguna (voiceKamus.js).

   Jadi setelah "beli kopi di Ferosa pakai BCA 12 ribu" kamu simpan, kalimat berbeda seperti
   "aku beli eskrim momoyo 25 ribu pake qris" atau "aku habis 20rb buat beli bensin pake tunai"
   tidak perlu AI: jenis dari kata kunci, kategori dari kata yang pernah kamu pakai (atau dari
   aturan merchant yang sudah ada), sisanya dari parser.

   Yang membuat AI tetap dipanggil: jenis tidak bisa ditentukan atau bertentangan, tidak ada
   nominal, ada kata pindah/transfer, tanggal bukan satu hari, atau parser menolak kalimatnya
   (mis. dua wallet disebut sekaligus).

   Mode ketat (bawaan modul ini): tebakan hanya bila ada bukti yang kamu ajarkan sendiri (atau
   kosakata bersama), atau kata kunci jenisnya berada di awal kalimat. Mode longgar (`anywhere`,
   dipakai Dashboard untuk SEMUA ucapan suara; "Hai Avara" tidak lagi diperlukan): kata kunci di mana
   pun cukup, asalkan ada nominal dan tepat satu jenis.

   Murni kecuali pembaca/penulis localStorage. Diuji lewat `node tests/test-voice-words.mjs`. */

import { split } from './voiceLearn.js'
import { parseVoice, spokenCategory } from './voiceCapture.js'
import { kategoriPilihan } from '../finance/kategoriSistem.js'

const KEY = (uid) => `avara:voice-words:${uid}`
export const MAX_WORDS = 500
const MIN_SEEN = 2 // kata jenis dianggap petunjuk setelah dua kali disimpan…
const MIN_SHARE = 0.9 // …dan hampir selalu berjenis sama
export const WORDS_HINT = 'Ditebak dari kata-katamu. Periksa dulu sebelum menyimpan.'

const EXPENSE = new Set([
  'beli', 'membeli', 'bayar', 'membayar', 'bayarin', 'jajan', 'belanja', 'habis', 'nyicil', 'traktir', 'ngisi',
  'topup', 'top', 'isi', 'langganan', 'bayaran', 'belanjaan', 'borong', 'order', 'pesan', 'booking',
  'sewa', 'cicil', 'angsur', 'tagih', 'bayarin', 'spend', 'keluar',
])
const INCOME = new Set([
  'gaji', 'gajian', 'terima', 'menerima', 'dapat', 'dapet', 'cashback', 'bonus', 'honor', 'thr', 'komisi',
  'jual', 'menjual', 'refund', 'reimburse', 'pengembalian', 'dividen', 'bunga', 'masuk', 'income',
])
const TRANSFER = new Set([
  'pindah', 'pindahkan', 'pindahin', 'transfer', 'transferkan', 'kirim', 'kirimin', 'tf', 'tarik', 'setor',
  'pindahin', 'mindah', 'mindahin',
])
/* Kata yang tidak perlu ada di catatan. */
const NOTE_NOISE = new Set([
  'aku', 'saya', 'tadi', 'tolong', 'coba', 'habis', 'buat', 'untuk', 'beli', 'membeli', 'bayar', 'membayar',
  'jajan', 'terima', 'menerima', 'dapat', 'dapet', 'dong', 'deh', 'ya', 'yah', 'sih', 'lah', 'nih', 'tuh',
])
const LEAD = new Set(['aku', 'saya', 'tadi', 'tolong', 'coba', 'udah', 'sudah'])

const MIN_AMOUNT = 100
const MAX_AMOUNT = 1_000_000_000
const emptyWords = () => ({ kind: {}, cat: {} })

/* ---------- yang dipelajari ---------- */

/** Peta baru setelah satu transaksi tersimpan. `terms` = kata layak (voteTerms); jenis transfer diabaikan. */
export function rememberWords(store, terms, kind, categoryId) {
  if (!Array.isArray(terms) || !terms.length || (kind !== 'pengeluaran' && kind !== 'pemasukan')) return store ?? emptyWords()
  const next = { kind: { ...(store?.kind ?? {}) }, cat: { ...(store?.cat ?? {}) } }
  for (const w of terms) {
    const k = { ...(next.kind[w] ?? { pengeluaran: 0, pemasukan: 0 }) }
    k[kind] += 1
    next.kind[w] = k
    if (categoryId) {
      const c = { ...(next.cat[w] ?? {}) }
      c[categoryId] = (c[categoryId] ?? 0) + 1
      next.cat[w] = c
    }
  }
  const all = Object.keys(next.kind)
  if (all.length > MAX_WORDS) {
    const weight = (w) => next.kind[w].pengeluaran + next.kind[w].pemasukan
    for (const w of all.sort((a, b) => weight(a) - weight(b)).slice(0, all.length - MAX_WORDS)) {
      delete next.kind[w]
      delete next.cat[w]
    }
  }
  return next
}

/** Jenis yang disimpulkan dari kebiasaanmu untuk satu kata: berulang dan hampir selalu sama. */
export function learnedKind(entry) {
  if (!entry) return null
  const total = entry.pengeluaran + entry.pemasukan
  if (total < MIN_SEEN) return null
  if (entry.pengeluaran / total >= MIN_SHARE) return 'pengeluaran'
  if (entry.pemasukan / total >= MIN_SHARE) return 'pemasukan'
  return null
}

/* ---------- menebak ---------- */

const live = (list) => (list ?? []).filter((x) => !x.archived_at && !x.sistem)

/** Kategori milikmu yang paling sering dipasangkan dengan kata-kata ini; seri → null. */
function personalCategory(rest, words, kind, categories) {
  const ok = new Set(kategoriPilihan(categories, kind).map((c) => c.id))
  const score = new Map()
  for (const w of new Set(rest)) {
    for (const [id, n] of Object.entries(words?.cat?.[w] ?? {})) {
      if (ok.has(id)) score.set(id, (score.get(id) ?? 0) + n)
    }
  }
  const ranked = [...score].sort((a, b) => b[1] - a[1])
  if (!ranked.length || (ranked.length > 1 && ranked[0][1] === ranked[1][1])) return null
  return ranked[0][0]
}

/** Kategori dari kosakata bersama yang cocok dengan salah satu kategorimu; seri → null. */
function sharedCategoryId(hits, kind, categories) {
  const byCat = new Map()
  for (const h of hits) if (h.kind === kind) byCat.set(h.cat, (byCat.get(h.cat) ?? 0) + h.n)
  const ranked = [...byCat].sort((a, b) => b[1] - a[1])
  if (!ranked.length || (ranked.length > 1 && ranked[0][1] === ranked[1][1])) return null
  const m = spokenCategory(ranked[0][0], kind, categories)
  return m.full ?? m.partial ?? null
}

/**
 * Ucapan → { prefill, why } atau null (pemanggil lanjut ke AI).
 * `src` = { words: kebiasaan pribadi, kamus: kosakata bersama, anywhere: kata jenis di mana pun cukup,
 *   wake: pengguna menyebut "Hai Avara" (setara `anywhere`) }.
 */
export function guessLocal(text, src = {}, ctx = {}, today = '') {
  const { words, kamus, wake = false, anywhere = wake } = src
  const { words: rest, amount, bad } = split(text, today)
  if (bad || !amount || amount.value < MIN_AMOUNT || amount.value > MAX_AMOUNT) return null
  if (rest.some((w) => TRANSFER.has(w))) return null

  /* Jenis: gabungan tiga sumber; harus tepat satu. */
  const kinds = new Set()
  let taught = false
  for (const w of new Set(rest)) {
    if (EXPENSE.has(w)) kinds.add('pengeluaran')
    if (INCOME.has(w)) kinds.add('pemasukan')
    const own = learnedKind(words?.kind?.[w])
    if (own) { kinds.add(own); taught = true }
  }
  const hits = [...new Set(rest)].flatMap((w) => kamus?.terms?.[w] ?? [])
  for (const h of hits) { kinds.add(h.kind); taught = true }
  if (kinds.size !== 1) return null
  const kind = [...kinds][0]

  const first = rest.find((w) => !LEAD.has(w))
  const cueFirst = EXPENSE.has(first) || INCOME.has(first)
  if (!anywhere && !taught && !cueFirst) return null

  const clean = String(text ?? '').split(/\s+/)
    .filter((w) => !NOTE_NOISE.has(w.toLowerCase().replace(/[^a-z]/g, '')))
    .join(' ')
  const r = parseVoice(`catat ${kind} ${clean}`, ctx, today)
  if (r.kind !== 'catat' || r.prefill.kind !== kind) return null

  const categoryId = personalCategory(rest, words, kind, ctx.categories)
    ?? sharedCategoryId(hits, kind, ctx.categories)
    ?? r.prefill.categoryId
  return { prefill: { ...r.prefill, categoryId: categoryId ?? '', hint: WORDS_HINT, toast: 'Ditebak dari katamu. Cek dulu.' } }
}

/* ---------- penyimpanan perangkat ---------- */

export function readWords(uid) {
  try {
    const v = JSON.parse(localStorage.getItem(KEY(uid)) || 'null')
    return v && typeof v === 'object' && v.kind && v.cat ? v : emptyWords()
  } catch {
    return emptyWords()
  }
}

/** Ingat kata-kata dari transaksi yang baru disimpan (nilai AKHIR form, termasuk koreksimu). */
export function saveWords(uid, terms, payload) {
  const next = rememberWords(readWords(uid), terms, payload?.kind, payload?.category_id)
  try { localStorage.setItem(KEY(uid), JSON.stringify(next)) } catch { /* mode privat */ }
}

export const wordCount = (store) => Object.keys(store?.kind ?? {}).length

/** Peta tanpa satu kata (jenis dan kategorinya). */
export function dropWord(store, word) {
  const kind = { ...(store?.kind ?? {}) }
  const cat = { ...(store?.cat ?? {}) }
  delete kind[word]
  delete cat[word]
  return { kind, cat }
}

/** Lupakan satu kata saja (dari halaman Kebiasaan suara). */
export function forgetWord(uid, word) {
  try { localStorage.setItem(KEY(uid), JSON.stringify(dropWord(readWords(uid), word))) } catch { /* mode privat */ }
}

export function forgetWords(uid) {
  try { localStorage.removeItem(KEY(uid)) } catch { /* mode privat */ }
}
