/* Impor: pencocokan nama kategori/wallet, finalisasi baris, dan penanda duplikat. */

import { kategoriPilihan } from '../finance/kategoriSistem.js'
import { norm } from './nilai.js'

/* ---------------- Penyatuan ---------------- */

/* Menebak kategori dari isi keterangan hanya bila nama kategorinya cukup panjang. */
const GUESS_MIN = 4

/* Kunci nama wallet untuk pencocokan persis (sama dengan `walletKey`): "Krom · Tumbas Rokok" bukan wallet "Krom". */
export const exactKey = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
/* `minLen`: panjang minimal sisi yang lebih pendek pada pencocokan sebagian (bukan persis). Nama pendek seperti
   "Kas" atau "Lain" mudah ikut tercocok dengan kata di keterangan mana pun. Bila beberapa nama cocok
   sebagian, yang terpanjang (paling spesifik) dipilih. */
export const matchName = (list, name, minLen = 0) => {
  if (!name) return null
  const n = norm(name)
  if (!n) return null
  const exact = list.find((x) => norm(x.name) === n)
  if (exact) return exact
  let best = null
  let bestLen = 0
  for (const x of list) {
    const k = norm(x.name)
    if (!k || Math.min(k.length, n.length) < minLen) continue
    if ((n.includes(k) || k.includes(n)) && k.length > bestLen) { best = x; bestLen = k.length }
  }
  return best
}
/* Mengubah hasil parsing menjadi baris siap simpan (id wallet & kategori sudah dicocokkan). */
export function finalizeRows(raw, { accounts = [], categories = [], fallbackAccount = '', fallbackCategory = '' } = {}) {
  return raw.map((r) => {
    /* `accountMatched` = wallet disebut berkas dan cocok namanya. Wallet cadangan (pilihan \"Wallet tujuan\")
       BUKAN kecocokan: baris seperti itu harus ikut berpindah saat pengguna mengganti wallet tujuan. */
    const byName = r.walletExact
      ? accounts.find((a) => exactKey(a.name) === exactKey(r.wallet_name)) || null
      : matchName(accounts, r.wallet_name)
    const wallet = byName || accounts.find((a) => a.id === fallbackAccount) || null
    const byKind = kategoriPilihan(categories, r.kind)
    const catByName = matchName(byKind, r.category_name)
    const guessed = r.note ? matchName(byKind, r.note, GUESS_MIN) : null
    const category = catByName || guessed
    return {
      ...r,
      account_id: wallet?.id || fallbackAccount || '',
      accountMatched: !!byName,
      category_id: category?.id || fallbackCategory || '',
      include: true,
    }
  })
}
/* Setelah Avara AI merapikan keterangan: baris yang keterangan barunya sama persis dengan catatan lama
   (mis. impor ulang statement yang dulu juga dirapikan AI) ditandai duplikat. Hanya dibandingkan dengan
   catatan LAMA, bukan antar baris berkas: dua pembelian kembar dengan kode referensi berbeda tetap sah. */
export function markAiDuplicates(rows, existing) {
  const seen = new Set((existing || []).map(dedupeKey))
  return rows.map((r) => (
    !r.duplicate && r.noteAi && r.include && seen.has(dedupeKey(r)) ? { ...r, duplicate: true, include: false } : r
  ))
}
/* Kunci duplikat ikut menyimpan wallet: nominal sama di dua wallet berbeda
   adalah dua transaksi yang sah. */
export function dedupeKey(t) {
  const acc = t?.account_id || t?.accountId || ''
  return `${acc}|${t?.occurred_on || t?.date}|${Math.round(Number(t?.amount))}|${norm(t?.note || '')}`
}
/* Dihitung per kunci: tiap catatan lama hanya "menghabiskan" satu baris berkas. Dua baris kembar di berkas
   (parkir Rp2.000 dua kali sehari) dengan satu catatan lama berarti satu duplikat dan satu transaksi baru;
   tanpa catatan lama keduanya baru. Dulu baris kembar dalam satu berkas ikut ditandai duplikat. */
export function markDuplicates(rows, existing) {
  const left = new Map()
  for (const t of existing || []) {
    const k = dedupeKey(t)
    left.set(k, (left.get(k) || 0) + 1)
  }
  return rows.map((r) => {
    if (r.pairedInto != null) return r
    const k = dedupeKey(r)
    const n = left.get(k) || 0
    if (!n) return r
    left.set(k, n - 1)
    return { ...r, duplicate: true, include: false }
  })
}
/* Impor ulang: transfer dari berkas yang sudah tercatat (wallet asal, wallet tujuan, nominal, dan tanggal sama)
   ditandai duplikat. Perlu dipisah dari `markDuplicates` karena transfer tersimpan di wallet asal saja. */
export function markPairDuplicates(rows, existing = []) {
  const used = new Set()
  return rows.map((r) => {
    if (!r.include || r.kind !== 'transfer' || r.pair?.source !== 'file') return r
    const t = (existing || []).find((x) => x && x.id && !used.has(x.id) && x.kind === 'transfer' && x.to_account_id
      && x.account_id === r.pair.fromAccountId && x.to_account_id === r.pair.toAccountId
      && Math.round(Number(x.amount)) === Math.round(Number(r.amount)) && x.occurred_on === r.date)
    if (!t) return r
    used.add(t.id)
    return { ...r, duplicate: true, include: false }
  })
}
