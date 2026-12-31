/* Label acara (#lebaran, #renovasi): hashtag di catatan transaksi untuk menjumlahkan
   pengeluaran lintas kategori tanpa membuat perjalanan. Murni (tanpa React/DOM/jaringan):
   diuji lewat `node tests/test-label-acara.mjs`. */

const TAG = /(^|[^\p{L}\p{N}_])#([\p{L}\p{N}_-]+)/gu
const MAX_CATATAN = 120

/** Bentuk baku label: huruf kecil, tanpa tanda # di depan. */
export function normalLabel(s) {
  return String(s ?? '').trim().replace(/^#+/, '').toLocaleLowerCase('id-ID')
}

/** Semua label (#tag) di satu catatan, urut kemunculan, tanpa duplikat. */
export function labelDariCatatan(note) {
  const out = []
  for (const m of String(note ?? '').matchAll(TAG)) {
    const l = normalLabel(m[2])
    if (l && !out.includes(l)) out.push(l)
  }
  return out
}

/** Catatan memuat label itu? */
export const adaLabel = (note, label) => labelDariCatatan(note).includes(normalLabel(label))

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Pasang #label ke catatan (tidak dobel). Bila melebihi batas, potong teks lama, bukan labelnya. */
export function pasangLabel(note, label, max = MAX_CATATAN) {
  const l = normalLabel(label)
  if (!l) return String(note ?? '')
  const s = String(note ?? '')
  if (labelDariCatatan(s).includes(l)) return s
  const tag = `#${l}`
  const base = s.trim()
  if (!base) return tag.slice(0, max)
  const next = `${base} ${tag}`
  if (next.length <= max) return next
  const room = max - tag.length - 1
  if (room <= 0) return tag.slice(0, max)
  return `${base.slice(0, room).trimEnd()} ${tag}`
}

/** Lepas #label dari catatan dan rapikan spasi ganda. */
export function lepasLabel(note, label) {
  const l = normalLabel(label)
  const s = String(note ?? '')
  if (!l) return s
  const re = new RegExp(`(^|[^\\p{L}\\p{N}_])#${escapeRe(l)}(?=$|[^\\p{L}\\p{N}_-])`, 'giu')
  return s.replace(re, '$1').replace(/\s{2,}/g, ' ').trim()
}

const bump = (map, key, amount) => {
  const cur = map.get(key) || { key, total: 0, count: 0 }
  cur.total += amount
  cur.count += 1
  map.set(key, cur)
}

const rows = (map) => [...map.values()].sort((a, b) => b.total - a.total || String(a.key).localeCompare(String(b.key)))

/**
 * Rekap pengeluaran per label: total, jumlah transaksi, rincian kategori/wallet/bulan,
 * rentang tanggal, dan daftar transaksi terbaru. Satu transaksi bisa punya beberapa label
 * dan ikut dijumlahkan di masing-masing label. Transaksi pemasukan/transfer diabaikan.
 */
export function rekapLabel(txs = []) {
  const map = new Map()
  for (const t of txs || []) {
    if (!t || t.kind !== 'pengeluaran') continue
    const labels = labelDariCatatan(t.note)
    if (!labels.length) continue
    const amount = Math.max(0, Number(t.amount) || 0)
    const day = String(t.occurred_on || '').slice(0, 10)
    for (const label of labels) {
      let r = map.get(label)
      if (!r) {
        r = { label, total: 0, count: 0, categories: new Map(), wallets: new Map(), months: new Map(), txs: [], first: day, last: day }
        map.set(label, r)
      }
      r.total += amount
      r.count += 1
      r.txs.push(t)
      bump(r.categories, t.category_id ?? 'none', amount)
      bump(r.wallets, t.account_id ?? 'none', amount)
      if (day.slice(0, 7)) bump(r.months, day.slice(0, 7), amount)
      if (day && (!r.first || day < r.first)) r.first = day
      if (day && (!r.last || day > r.last)) r.last = day
    }
  }
  return [...map.values()]
    .map((r) => ({
      label: r.label,
      total: r.total,
      count: r.count,
      categories: rows(r.categories),
      wallets: rows(r.wallets),
      months: [...r.months.values()].sort((a, b) => String(b.key).localeCompare(String(a.key))),
      txs: r.txs.slice().sort((a, b) => String(b.occurred_on || '').localeCompare(String(a.occurred_on || '')) || String(b.id ?? '').localeCompare(String(a.id ?? ''))),
      first: r.first || null,
      last: r.last || null,
    }))
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label))
}

/** Label yang pernah dipakai, untuk saran di lembar Catatan. */
export function saranLabel(txs = [], limit = 8) {
  const map = new Map()
  for (const t of txs || []) {
    if (!t) continue
    const day = String(t.occurred_on || '')
    for (const label of labelDariCatatan(t.note)) {
      const cur = map.get(label) || { label, count: 0, last: '' }
      cur.count += 1
      if (day > cur.last) cur.last = day
      map.set(label, cur)
    }
  }
  return [...map.values()]
    .sort((a, b) => b.count - a.count || String(b.last).localeCompare(String(a.last)) || a.label.localeCompare(b.label))
    .slice(0, limit)
}
