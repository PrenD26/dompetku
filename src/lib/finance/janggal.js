/* Peringatan pengeluaran janggal. Murni (tanpa React/DOM/jaringan), diuji lewat
   `node tests/test-janggal.mjs`.

   Dua pola yang dicari:
   1. `lonjakanPengeluaran` — satu pengeluaran dalam 7 hari terakhir jauh di atas
      kebiasaan (median) transaksi sejenis di 90 hari sebelumnya. Contoh:
      "Makan di luar 2,5× biasanya".
   2. `transaksiMiripHariIni` — dua pengeluaran mirip di hari yang sama memakai
      aturan `cariGanda` (jenis, nominal, kategori, waktu berdekatan). */

import { cariGanda } from './ganda.js'
import { merchantKey } from './rules.js'

const ymd = (d) => d.toLocaleDateString('en-CA')
const parse = (s) => new Date(s + 'T00:00:00')
const num = (v) => Number(v) || 0
const geser = (day, n) => {
  const d = parse(day)
  d.setDate(d.getDate() + n)
  return ymd(d)
}

export const JANGGAL = {
  hariBaru: 7,      /* transaksi dalam 7 hari terakhir diperiksa */
  hariBasis: 90,    /* pembanding diambil dari 90 hari sebelumnya */
  minBasis: 3,      /* minimal 3 transaksi biasa */
  rasio: 2,         /* minimal 2× median */
  minSelisih: 50000, /* selisih minimal Rp50.000 supaya pengeluaran kecil tidak gaduh */
}

function median(values) {
  const list = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b)
  if (list.length === 0) return 0
  const mid = Math.floor(list.length / 2)
  return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2
}

const kunciGrup = (t) => {
  if (t.category_id) return `c:${t.category_id}`
  const key = merchantKey(t.note)
  return key ? `m:${key}` : ''
}

/* Transaksi pengeluaran terbesar yang janggal dibanding kebiasaan kelompoknya.
   Hasil: { tx, label, amount, base, ratio, key } atau null. */
export function lonjakanPengeluaran(txs = [], opts = {}) {
  const { categories = [], today, skip = new Set() } = opts
  if (!today) return null
  const catName = Object.fromEntries(categories.map((c) => [String(c.id), c.name]))
  const recentStart = geser(today, -(JANGGAL.hariBaru - 1))
  const basisStart = geser(today, -JANGGAL.hariBasis)
  const pengeluaran = txs.filter(
    (t) => t.kind === 'pengeluaran' && num(t.amount) > 0 && t.occurred_on && !skip.has(String(t.category_id)),
  )

  const recent = pengeluaran
    .filter((t) => t.occurred_on >= recentStart && t.occurred_on <= today)
    .map((t) => ({ t, key: kunciGrup(t) }))
    .filter((x) => x.key)

  const basisByKey = new Map()
  for (const t of pengeluaran) {
    if (t.occurred_on < basisStart || t.occurred_on >= recentStart) continue
    const key = kunciGrup(t)
    if (!key) continue
    basisByKey.set(key, [...(basisByKey.get(key) ?? []), num(t.amount)])
  }

  let best = null
  for (const { t, key } of recent) {
    const basis = basisByKey.get(key) ?? []
    if (basis.length < JANGGAL.minBasis) continue
    const base = median(basis)
    if (!(base > 0)) continue
    const ratio = num(t.amount) / base
    if (ratio < JANGGAL.rasio || num(t.amount) - base < JANGGAL.minSelisih) continue
    if (!best || ratio > best.ratio || (ratio === best.ratio && num(t.amount) > best.amount)) {
      const label = t.category_id
        ? (catName[String(t.category_id)] ?? 'Kategori')
        : String(t.note ?? 'Pengeluaran').trim() || 'Pengeluaran'
      best = { tx: t, key, label, amount: num(t.amount), base, ratio }
    }
  }
  return best
}

/* Kelompok pengeluaran mirip di hari yang sama (aturan `cariGanda`). Tiap
   kelompok berisi 2 transaksi atau lebih, diurutkan dari total terbesar. */
export function transaksiMiripHariIni(txs = [], today, now = Date.now()) {
  if (!today) return []
  const list = txs
    .filter((t) => t.kind === 'pengeluaran' && t.occurred_on === today)
    .sort((a, b) => (
      String(a.occurred_time ?? '').localeCompare(String(b.occurred_time ?? '')) ||
      String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')) ||
      num(b.amount) - num(a.amount)
    ))
  const used = new Set()
  const groups = []
  for (let i = 0; i < list.length; i++) {
    if (used.has(i)) continue
    const group = [list[i]]
    for (let j = i + 1; j < list.length; j++) {
      if (used.has(j)) continue
      const t = list[j]
      const ref = Date.parse(t.created_at)
      const nowRef = Number.isFinite(ref) ? ref : now
      if (group.some((g) => cariGanda([g], t, nowRef))) {
        group.push(t)
        used.add(j)
      }
    }
    if (group.length >= 2) {
      used.add(i)
      groups.push(group)
    }
  }
  return groups.sort((a, b) => (
    b.reduce((s, t) => s + num(t.amount), 0) - a.reduce((s, t) => s + num(t.amount), 0)
  ))
}
