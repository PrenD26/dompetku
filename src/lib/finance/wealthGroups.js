/* Pengelompokan untuk rincian Total Kekayaan: wallet per jenis, investasi per
   tipe. Murni angka dan teks — tanpa React — supaya bisa diuji di Node
   (`npm run test:kekayaan`).

   Kelompok diurutkan dari yang terbesar, dan isinya juga. Kelompok terbesar
   itulah yang dibuka bawaan: daftar tetap pendek walau wallet-nya banyak, tapi
   angka yang paling menjelaskan total langsung terlihat. */
import { TYPE_LABEL, SUBTYPE_LABEL, qtyText } from './investasi.js'
import { indukKey } from './walletInduk.js'

/* Kelompok berisi satu baris tidak perlu dropdown: membukanya hanya menampilkan
   satu baris yang sudah bisa ditulis langsung. Ubah di sini bila ambangnya mau
   dinaikkan (mis. 3 supaya dua isi pun tampil terbuka). */
export const MIN_COLLAPSIBLE = 2
export const isCollapsible = (g) => g.items.length >= MIN_COLLAPSIBLE

/* Kunci kelompok yang dibuka bawaan: yang terbesar di antara yang bisa
   dibuka-tutup (kelompok sudah urut dari terbesar). */
export const defaultOpenKey = (groups) => groups.find(isCollapsible)?.key ?? null

export const WALLET_KIND_LABEL = { bank: 'Bank', ewallet: 'E-wallet', tunai: 'Tunai' }

const byAmount = (a, b) => b.amount - a.amount
const byTotal = (a, b) => b.total - a.total || a.label.localeCompare(b.label, 'id')

function bucket(rows, keyOf, labelOf) {
  const map = new Map()
  for (const row of rows) {
    const key = keyOf(row)
    if (!map.has(key)) map.set(key, { key, label: labelOf(key), total: 0, items: [] })
    const g = map.get(key)
    g.total += row.amount
    g.items.push(row)
  }
  for (const g of map.values()) g.items.sort(byAmount)
  return [...map.values()].sort(byTotal)
}

/* accounts: [{ id, name, kind, balance }] → [{ key, label, total, items: [{ id, name, kind, amount }] }] */
export function groupWallets(accounts = []) {
  const rows = accounts.map((a) => ({ id: a.id, name: a.name, kind: a.kind, amount: Number(a.balance) || 0, induk: a.induk }))
  return bucket(foldInduk(rows), (r) => r.kind ?? 'lainnya', (k) => WALLET_KIND_LABEL[k] ?? 'Lainnya')
}

/* Kantong satu bank (induk sama, jenis sama, dua atau lebih) tampil sebagai SATU baris: nama induknya, jumlah
   kantong di keterangan. Totalnya tetap sama, hanya cara menampilkannya yang lebih ringkas. */
function foldInduk(rows) {
  const groups = new Map()
  for (const r of rows) {
    const k = r.induk ? `${r.kind}|${indukKey(r.induk)}` : ''
    if (!k) continue
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k).push(r)
  }
  const out = []
  const done = new Set()
  for (const r of rows) {
    const k = r.induk ? `${r.kind}|${indukKey(r.induk)}` : ''
    const list = k ? groups.get(k) : null
    if (!list || list.length < 2) { out.push(r); continue }
    if (done.has(k)) continue
    done.add(k)
    out.push({
      id: `induk:${k}`,
      name: String(list[0].induk).trim(),
      kind: r.kind,
      amount: list.reduce((s, x) => s + x.amount, 0),
      sub: `${list.length} kantong`,
    })
  }
  return out
}

/* Hanya aset yang benar-benar dimiliki (qty > 0), sama dengan yang dijumlah
   `totalOf`, supaya total kelompok selalu cocok dengan angka di atasnya. */
export function groupHoldings(holdings = []) {
  const rows = holdings.filter((h) => h.qty > 0).map((h) => ({
    id: h.id,
    name: h.name,
    type: h.type,
    provider: h.provider,
    sub: [SUBTYPE_LABEL[h.subtype], qtyText(h)].filter(Boolean).join(' \u00B7 '),
    amount: Number(h.value) || 0,
  }))
  return bucket(rows, (r) => r.type ?? 'lainnya', (k) => TYPE_LABEL[k] ?? 'Lainnya')
}
