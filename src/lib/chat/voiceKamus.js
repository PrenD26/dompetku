/* Kosakata suara bersama: yang dipelajari satu pengguna ikut membantu pengguna lain.

   Yang dibagikan HANYA pasangan "kata → kategori standar" (mis. kopi → makan minum), tidak
   pernah kalimat utuh, nominal, catatan, nama wallet, atau id. Server baru memberikan sebuah
   pasangan ke semua orang bila ≥ 5 pengguna berbeda sepakat dan ≥ 60% suara memilih kategori
   itu (lihat migrasi `kamus_suara`). Jadi satu orang tidak bisa memengaruhi atau membocorkan apa pun.

   Dipakai oleh `voiceWords.js` sebagai salah satu sumber tebakan di HP sebelum AI.

   Murni (tanpa React/DOM/jaringan) kecuali pembaca/penulis localStorage; pemanggilan Supabase
   di-inject. Diuji lewat `node tests/test-voice-kamus.mjs` dan `test-voice-words.mjs`. */

import { lessonKey, split } from './voiceLearn.js'

const KEY = 'avara:kamus'
export const KAMUS_TTL = 24 * 60 * 60 * 1000
export const MAX_TERMS = 8

const KINDS = new Set(['pengeluaran', 'pemasukan'])

/* Hanya kategori umum yang boleh dibagikan, supaya nama kategori buatan pengguna
   (\"Cicilan Budi\") tidak pernah keluar dari perangkat. */
const SHARED_CATEGORIES = new Set([
  'makan minum', 'makanan', 'minuman', 'transportasi', 'transport', 'belanja', 'tagihan', 'kesehatan',
  'hiburan', 'pendidikan', 'rumah', 'pulsa', 'internet', 'bensin', 'donasi', 'zakat', 'cicilan',
  'asuransi', 'pakaian', 'perawatan', 'langganan', 'anak', 'hadiah', 'liburan', 'olahraga', 'kendaraan',
  'gaji', 'bonus', 'setoran', 'investasi', 'usaha', 'freelance', 'cashback', 'penjualan',
])

/* Kata yang tidak membawa makna kategori. */
const STOP = new Set([
  'aku', 'saya', 'tadi', 'tolong', 'coba', 'dong', 'deh', 'nih', 'yang', 'dan', 'dengan', 'untuk', 'dari',
  'pada', 'dalam', 'atau', 'juga', 'saja', 'aja', 'sama', 'oleh', 'pakai', 'pake', 'pakek', 'via', 'lewat',
  'beli', 'bayar', 'membeli', 'membayar', 'catat', 'tambah', 'kemarin', 'lusa', 'pagi', 'siang', 'sore',
  'malam', 'hari', 'ini', 'itu', 'sudah', 'lagi', 'ribu', 'juta', 'rupiah', 'tanggal', 'bulan', 'minggu',
])

/** Nama kategori → bentuk baku (huruf kecil, tanpa & / dan). Kosong bila bukan kategori umum. */
export function sharedCategory(name) {
  const n = String(name ?? '').toLowerCase().replace(/&/g, ' ').replace(/[^a-z]+/g, ' ')
    .split(' ').filter((w) => w && w !== 'dan').join(' ')
  return SHARED_CATEGORIES.has(n) ? n : ''
}

const words = (s) => String(s ?? '').toLowerCase().split(/[^a-z]+/).filter(Boolean)

/** Kata dalam ucapan yang layak dibagikan sebagai suara. Nama wallet, nama kontak hutang, dan
 *  kata pengisi tidak ikut. Maksimal MAX_TERMS. */
export function voteTerms(text, ctx = {}, today = '') {
  const own = new Set([
    ...(ctx.accounts ?? []).flatMap((a) => words(a.name)),
    ...(ctx.debts ?? []).flatMap((d) => words(d.contact_name)),
  ])
  const out = []
  for (const w of split(text, today).words) {
    if (!/^[a-z]{3,20}$/.test(w) || STOP.has(w) || own.has(w) || out.includes(w)) continue
    out.push(w)
    if (out.length >= MAX_TERMS) break
  }
  return out
}

/** Bawa pola kalimat dan kata-kata suara di prefill; baru dipakai setelah form disimpan. */
export function withLearn(prefill, text, ctx = {}, today = '', { vote = true } = {}) {
  const key = lessonKey(text, today)
  if (!key) return prefill
  return { ...prefill, learn: { key, terms: vote ? voteTerms(text, ctx, today) : [] } }
}

/** Suara yang dikirim setelah transaksi disimpan, atau null (tidak ada yang layak dibagikan). */
export function votePayload(learn, payload, categories = [], { share = true } = {}) {
  if (!share || !learn?.terms?.length) return null
  if (!KINDS.has(payload?.kind) || !payload.category_id) return null
  const found = (categories ?? []).find((c) => c.id === payload.category_id && !c.sistem)
  const cat = sharedCategory(found?.name)
  if (!cat) return null
  return { p_terms: learn.terms.slice(0, MAX_TERMS), p_kind: payload.kind, p_category: cat }
}

/** Baris server [{ term, kind, category, voters }] → { at, terms: { kata: [{ kind, cat, n }] } }. */
export function buildKamus(rows, now = Date.now()) {
  const terms = {}
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!/^[a-z]{3,20}$/.test(r?.term) || !KINDS.has(r.kind) || !SHARED_CATEGORIES.has(r.category)) continue
    const n = Number(r.voters)
    if (!(n > 0)) continue
    ;(terms[r.term] ??= []).push({ kind: r.kind, cat: r.category, n })
  }
  return { at: now, terms }
}

export const kamusStale = (k, now = Date.now()) => !k || !(now - k.at < KAMUS_TTL)

/* ---------- penyimpanan perangkat + jaringan ---------- */

export function readKamus() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null')
    return v && typeof v === 'object' && v.terms && typeof v.terms === 'object' ? v : null
  } catch {
    return null
  }
}

/** Unduh kosakata terbaru lewat `rpc('kamus_suara_baca')`. Gagal → kosakata lama tetap dipakai. */
export async function refreshKamus(rpc) {
  try {
    const { data, error } = await rpc('kamus_suara_baca')
    if (error) return null
    const k = buildKamus(data)
    localStorage.setItem(KEY, JSON.stringify(k))
    return k
  } catch {
    return null
  }
}
