/* Logika murni untuk meninjau dan memperbaiki beberapa transaksi dari satu ucapan
   (`components/transaction/BatchReview.jsx` dan `BatchEdit.jsx`). Tanpa DOM, jam,
   atau jaringan; diuji lewat `node tests/test-voice-batch-edit.mjs`.

   Baris batch adalah `prefill` dari `parseVoiceBatch`: { kind, accountId, toId,
   categoryId, amount, note, date?, heard }. Pengenal suara sering keliru ("gaji"
   jadi "gajih", "2 juta" jadi "20 juta"), jadi tiap baris harus bisa diperbaiki
   tanpa mengulang seluruh ucapan. Yang ada di sini:
   - saldo diperiksa untuk SELURUH baris sekaligus (dipindah dari BatchReview),
   - penanda nominal yang mencurigakan + usulan nilai yang dimaksud,
   - usulan perbaikan catatan dari nama kategori ("Gajih" → "Gaji"),
   - hapus baris yang bisa diurungkan,
   - ucapan ulang untuk SATU baris tanpa menyentuh baris lain. */

import { parseVoice } from './voiceCapture.js'

/* Nominal sebesar ini ke atas ditandai "cek nominal" sampai pengguna membuka dan menyimpan barisnya. */
export const BIG_AMOUNT = 10_000_000

const num = (v) => Number(v) || 0

/** Total keluar (pengeluaran) dan masuk (pemasukan); transfer tidak dihitung. */
export function totals(items) {
  let out = 0
  let inn = 0
  for (const it of items) {
    if (it.kind === 'pengeluaran') out += num(it.amount)
    else if (it.kind === 'pemasukan') inn += num(it.amount)
  }
  return { out, in: inn }
}

/** Perubahan saldo per wallet bila SEMUA baris disimpan. */
function deltas(items) {
  const delta = {}
  const add = (id, n) => { delta[id] = (delta[id] ?? 0) + n }
  for (const it of items) {
    const amount = num(it.amount)
    if (it.kind === 'pemasukan') add(it.accountId, amount)
    else if (it.kind === 'pengeluaran') add(it.accountId, -amount)
    else { add(it.accountId, -amount); add(it.toId, amount) }
  }
  return delta
}

/**
 * Wallet yang saldonya jadi minus bila semua baris disimpan, beserta baris
 * (nomor mulai 0) yang mengambil dari wallet itu.
 * → [{ account, balance, spend, short, rows }] ; kosong bila aman.
 */
export function shortages(items, accounts) {
  const delta = deltas(items)
  const out = []
  for (const a of accounts) {
    const balance = num(a.balance)
    const after = balance + (delta[a.id] ?? 0)
    if (after >= 0) continue
    const rows = []
    let spend = 0
    items.forEach((it, i) => {
      if (it.accountId === a.id && (it.kind === 'pengeluaran' || it.kind === 'transfer')) {
        rows.push(i)
        spend += num(it.amount)
      }
    })
    out.push({ account: a, balance, spend, short: -after, rows })
  }
  return out
}

/**
 * Nominal mencurigakan: besar dan belum diperiksa. `suggest` = sepersepuluhnya,
 * kesalahan yang paling sering ("2 juta" terbaca 20 juta); null bila tak bulat.
 */
export function flagAmount(item) {
  if (item.checked) return null
  const amount = num(item.amount)
  if (amount < BIG_AMOUNT) return null
  return { suggest: amount % 10 === 0 ? amount / 10 : null }
}

export function flaggedRows(items) {
  const rows = []
  items.forEach((it, i) => { if (flagAmount(it)) rows.push(i) })
  return rows
}

/** Jarak edit (Levenshtein) dua kata, tanpa memandang huruf besar. */
export function editDistance(a, b) {
  const s = a.toLowerCase()
  const t = b.toLowerCase()
  if (s === t) return 0
  let prev = Array.from({ length: t.length + 1 }, (_, i) => i)
  for (let i = 1; i <= s.length; i += 1) {
    const cur = [i]
    for (let j = 1; j <= t.length; j += 1) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (s[i - 1] === t[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[t.length]
}

const wordsOf = (s) => String(s ?? '').split(/[^\p{L}\p{N}]+/u).filter(Boolean)

/**
 * Usulan catatan yang salah dengar: satu kata di catatan yang mirip (selisih 1
 * huruf, atau 2 untuk kata panjang) dengan kata di nama kategori sejenis, padahal
 * bukan kata persis di sana. → catatan yang sudah diperbaiki, atau null.
 */
export function suggestNote(note, categories = [], kind = 'pengeluaran') {
  const pool = new Set()
  for (const c of categories) {
    if (c.archived_at || c.sistem || (c.kind && c.kind !== kind)) continue
    for (const w of wordsOf(c.name)) if (w.length >= 4) pool.add(w.toLowerCase())
  }
  if (!pool.size) return null
  let best = null
  for (const w of wordsOf(note)) {
    if (w.length < 4 || pool.has(w.toLowerCase())) continue
    const limit = w.length >= 6 ? 2 : 1
    for (const p of pool) {
      const d = editDistance(w, p)
      if (d > 0 && d <= limit && (!best || d < best.d)) best = { word: w, to: p, d }
    }
  }
  if (!best) return null
  const to = /^\p{Lu}/u.test(best.word) ? best.to[0].toUpperCase() + best.to.slice(1) : best.to
  return String(note).replace(best.word, to)
}

/** Ganti satu baris tanpa mengubah yang lain. */
export const patchAt = (items, index, patch) =>
  items.map((it, i) => (i === index ? { ...it, ...patch } : it))

/** Buang satu baris; `removed` dipakai `restoreAt` untuk mengurungkan. */
export function removeAt(items, index) {
  if (index < 0 || index >= items.length) return { items, removed: null }
  return { items: items.filter((_, i) => i !== index), removed: { item: items[index], index } }
}

/** Kembalikan baris yang dibuang ke posisi semula (atau ke akhir bila daftar sudah lebih pendek). */
export function restoreAt(items, removed) {
  if (!removed) return items
  const at = Math.min(removed.index, items.length)
  return [...items.slice(0, at), removed.item, ...items.slice(at)]
}

/** Baris kosong untuk "Tambah transaksi": pengeluaran dari wallet terakhir dipakai, nominal belum diisi. */
export function blankItem({ accounts = [], lastAccountId = '', today = '' } = {}) {
  const live = accounts.find((a) => a.id === lastAccountId) ?? accounts[0]
  return {
    kind: 'pengeluaran',
    accountId: live?.id ?? '',
    toId: '',
    categoryId: '',
    amount: 0,
    note: '',
    date: today,
    time: '',
    heard: '',
    blank: true,
  }
}

/** Galat satu baris yang menghalangi penyimpanan, atau null. `n` = nomor baris mulai 1. */
export function rowProblem(item, n) {
  if (!(num(item.amount) > 0)) return `Baris ${n}: nominal belum diisi.`
  if (!item.accountId) return `Baris ${n}: wallet belum dipilih.`
  if (item.kind === 'transfer' && (!item.toId || item.toId === item.accountId)) {
    return `Baris ${n}: wallet tujuan belum dipilih.`
  }
  return null
}

/** Galat pertama dari seluruh baris, atau null. */
export function firstProblem(items) {
  for (const [i, it] of items.entries()) {
    const p = rowProblem(it, i + 1)
    if (p) return p
  }
  return null
}

/**
 * Ucapan ulang untuk SATU baris ("dua juta gaji bulanan"): jenis baris tetap,
 * wallet lama dipakai bila tidak disebut, dan baris lain tidak tersentuh.
 * → { kind: 'ok', patch } | { kind: 'clarify', title, options: [{ id, label, patch }] } | { kind: 'error', error }
 */
export function redictate(item, said, ctx = {}, today = '') {
  const text = String(said ?? '').trim()
  if (!text) return { kind: 'error', error: 'Tidak ada suara yang terdengar.' }
  const lead = item.kind === 'transfer' ? 'catat pindah' : `catat ${item.kind}`
  const r = parseVoice(`${lead} ${text}`, { ...ctx, lastAccountId: item.accountId }, today)

  const toPatch = (p) => ({
    kind: item.kind,
    accountId: p.accountId || item.accountId,
    toId: item.kind === 'transfer' ? (p.toId || item.toId) : '',
    categoryId: item.kind === 'transfer' ? '' : p.categoryId,
    amount: p.amount,
    note: p.note,
    date: p.date ?? item.date,
    heard: p.heard,
    checked: false,
  })

  if (r.kind === 'catat') return { kind: 'ok', patch: toPatch(r.prefill) }
  if (r.kind === 'clarify') {
    return {
      kind: 'clarify',
      title: r.title,
      options: (r.options ?? []).map((o) => ({ id: o.id, label: o.label, patch: toPatch(o.prefill) })),
    }
  }
  return { kind: 'error', error: r.kind === 'error' ? r.error : 'Belum terdengar sebagai transaksi.' }
}
