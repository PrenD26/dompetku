/* Kebiasaan suara: AvaraAI belajar dari kalimat yang SUDAH kamu simpan.

   Alurnya:
   1. Kalimat berantakan dipahami AvaraAI (butuh token) → form Catat terbuka.
   2. Kamu memeriksa lalu menyimpan. Nilai AKHIR di form (termasuk koreksimu) diingat
      sebagai "pelajaran" untuk pola kalimat itu.
   3. Lain kali kalimat serupa diucapkan, pelajaran dipakai langsung di HP: tanpa AI,
      tanpa internet, tanpa token. Form tetap terbuka untuk diperiksa; tidak ada yang
      disimpan otomatis.

   Pola kalimat = kata-kata yang tersisa setelah nominal dan frasa tanggal dibuang, tanpa
   urutan dan tanpa kata ganda. Jadi "kemarin beli kopi 9000 di ferosa pakai bca" dan
   "beli kopi di ferosa pake bca 12 ribu" memakai pelajaran yang sama; nominal dan tanggalnya
   selalu dibaca dari ucapan yang baru.

   Hanya pelajaran yang masih berlaku yang dipakai: wallet/kategori yang sudah dihapus atau
   diarsipkan membuat pelajaran dilewati (AI dipanggil lagi, lalu pelajaran diperbarui).
   Disimpan per perangkat di localStorage (seperti koreksi nama di voiceAlias.js).

   Bagian peta dan pencocokan murni, diuji lewat `node tests/test-voice-learn.mjs`;
   hanya pembaca/penulis localStorage yang menyentuh perangkat. */

import { findDatePhrase } from '../finance/cariTanggal.js'
import { dayFromSpec, findAmount, tokenize } from './voiceCapture.js'
import { kategoriPilihan } from '../finance/kategoriSistem.js'

const KEY = (uid) => `avara:voice-learn:${uid}`
export const MAX_LESSONS = 150
const MIN_KEY_WORDS = 3
const MIN_AMOUNT = 100
const MAX_AMOUNT = 1_000_000_000
const MAX_NOTE = 120
const KINDS = new Set(['pengeluaran', 'pemasukan', 'transfer'])

export const LEARN_HINT = 'Diingat dari kebiasaanmu. Periksa dulu sebelum menyimpan.'

/* Kata pengisi yang tidak mengubah maksud kalimat. */
const NOISE = new Set(['aku', 'saya', 'tadi', 'tolong', 'coba', 'dong', 'deh', 'nih', 'ya', 'rp'])
/* Ejaan lisan yang sama artinya. */
const SAME = new Map([['pake', 'pakai'], ['pakek', 'pakai'], ['memakai', 'pakai'], ['menggunakan', 'pakai']])

/** Ucapan → bagian-bagiannya: kata tersisa, tanggal, nominal. `bad` = frasa tanggal bukan satu hari. */
export function split(text, today) {
  const words = tokenize(text)
  let date = ''
  let bad = false
  const hit = findDatePhrase(words, today)
  if (hit) {
    const day = dayFromSpec(hit.spec, today)
    if (!day) bad = true
    else if (day !== today) date = day
    words.splice(hit.i, hit.len)
  }
  const amount = findAmount(words)
  if (amount) words.splice(amount.start, amount.end - amount.start)
  return { words, date, amount, bad }
}

/** Pola kalimat. Kosong bila terlalu pendek untuk dikenali dengan aman. */
export function lessonKey(text, today = '') {
  const { words } = split(text, today)
  const kept = words
    .map((w) => SAME.get(w) ?? w)
    .filter((w) => /[a-z]/.test(w) && !NOISE.has(w))
  const uniq = [...new Set(kept)].sort()
  return uniq.length >= MIN_KEY_WORDS ? uniq.join(' ') : ''
}

const emptyStore = () => ({ items: {}, hits: 0 })

const cleanNote = (v) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NOTE)

/** Nilai akhir form → bentuk yang disimpan. Null bila tidak layak diingat. */
export function lessonFrom(payload) {
  const kind = payload?.kind
  if (!KINDS.has(kind) || !payload?.account_id) return null
  if (kind === 'transfer' && (!payload.to_account_id || payload.to_account_id === payload.account_id)) return null
  return {
    kind,
    accountId: payload.account_id,
    toId: kind === 'transfer' ? payload.to_account_id : '',
    categoryId: kind === 'transfer' ? '' : payload.category_id || '',
    note: cleanNote(payload.note),
  }
}

const sameLesson = (a, b) =>
  a.kind === b.kind && a.accountId === b.accountId && a.toId === b.toId
  && a.categoryId === b.categoryId && a.note === b.note

/** Peta baru dengan satu pelajaran. Nilai sama → `n` naik; nilai berbeda (koreksi) → diganti, `n` kembali 1. */
export function rememberLesson(store, key, lesson, now = Date.now()) {
  if (!key || !lesson) return store
  const items = { ...(store?.items ?? {}) }
  const old = items[key]
  items[key] = { ...lesson, n: old && sameLesson(old, lesson) ? old.n + 1 : 1, at: now }
  const keys = Object.keys(items)
  if (keys.length > MAX_LESSONS) {
    keys.sort((a, b) => items[a].at - items[b].at)
    for (const k of keys.slice(0, keys.length - MAX_LESSONS)) delete items[k]
  }
  return { items, hits: store?.hits ?? 0 }
}

const live = (list) => (list ?? []).filter((x) => !x.archived_at && !x.sistem)

/**
 * Ucapan → isian form dari pelajaran, atau null (pemanggil lanjut ke jalur berikutnya).
 * Tanpa nominal, frasa tanggal bukan satu hari, atau pelajaran sudah tidak berlaku → null.
 */
export function recallLesson(text, store, ctx = {}, today = '') {
  const key = lessonKey(text, today)
  const les = key ? store?.items?.[key] : null
  if (!les) return null

  const { date, amount, bad } = split(text, today)
  if (bad || !amount || amount.value < MIN_AMOUNT || amount.value > MAX_AMOUNT) return null

  const wallets = live(ctx.accounts)
  const wallet = wallets.find((a) => a.id === les.accountId)
  if (!wallet) return null
  const to = les.kind === 'transfer' ? wallets.find((a) => a.id === les.toId) : null
  if (les.kind === 'transfer' && (!to || to.id === wallet.id)) return null

  /* Kategori yang sudah hilang tidak membatalkan pelajaran; kolomnya dikosongkan saja. */
  const category = les.kind === 'transfer'
    ? null
    : kategoriPilihan(ctx.categories, les.kind).find((c) => c.id === les.categoryId) ?? null

  return {
    key,
    prefill: {
      kind: les.kind,
      accountId: wallet.id,
      toId: to?.id ?? '',
      categoryId: category?.id ?? '',
      amount: amount.value,
      note: les.note,
      ...(date ? { date } : {}),
      hint: LEARN_HINT,
      toast: 'Diingat dari kebiasaanmu. Cek dulu.',
      learn: { key },
    },
  }
}

/* ---------- penyimpanan perangkat ---------- */

export function readLessons(uid) {
  try {
    const v = JSON.parse(localStorage.getItem(KEY(uid)) || 'null')
    return v && typeof v === 'object' && v.items && typeof v.items === 'object' ? { items: v.items, hits: Number(v.hits) || 0 } : emptyStore()
  } catch {
    return emptyStore()
  }
}

const write = (uid, store) => {
  try { localStorage.setItem(KEY(uid), JSON.stringify(store)) } catch { /* mode privat */ }
}

/** Ingat nilai akhir form yang baru disimpan. `payload` = isi transaksi yang disimpan. */
export function saveLesson(uid, key, payload) {
  const lesson = lessonFrom(payload)
  if (!lesson || !key) return
  write(uid, rememberLesson(readLessons(uid), key, lesson))
}

/** Catat satu pemanggilan AI yang dihemat. */
export function noteHit(uid) {
  const s = readLessons(uid)
  write(uid, { ...s, hits: s.hits + 1 })
}

export const lessonStats = (store) => ({ patterns: Object.keys(store?.items ?? {}).length, hits: store?.hits ?? 0 })

/** Peta tanpa satu pelajaran. */
export function dropLesson(store, key) {
  const items = { ...(store?.items ?? {}) }
  delete items[key]
  return { items, hits: store?.hits ?? 0 }
}

/** Lupakan satu pelajaran saja (dari halaman Kebiasaan suara). */
export function forgetLesson(uid, key) {
  write(uid, dropLesson(readLessons(uid), key))
}

export function forgetLessons(uid) {
  try { localStorage.removeItem(KEY(uid)) } catch { /* mode privat */ }
}
