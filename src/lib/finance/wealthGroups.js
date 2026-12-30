/* Pengelompokan untuk rincian Total Kekayaan: wallet per jenis, investasi per
   tipe. Murni angka dan teks — tanpa React — supaya bisa diuji di Node
   (`npm run test:kekayaan`).

   Kelompok diurutkan dari yang terbesar, dan isinya juga. Kelompok terbesar
   itulah yang dibuka bawaan: daftar tetap pendek walau wallet-nya banyak, tapi
   angka yang paling menjelaskan total langsung terlihat. */
import { TYPE_LABEL, SUBTYPE_LABEL, qtyText, groupKeyOf, isAsetFisik } from './investasi.js'
import { groupByInduk, kantongName } from './walletInduk.js'
import { cashAccounts } from './paylater.js'

/* Kelompok berisi satu baris tidak perlu dropdown: membukanya hanya menampilkan
   satu baris yang sudah bisa ditulis langsung. Ubah di sini bila ambangnya mau
   dinaikkan (mis. 3 supaya dua isi pun tampil terbuka). */
export const MIN_COLLAPSIBLE = 2
export const isCollapsible = (g) => g.items.length >= MIN_COLLAPSIBLE

/* Kunci kelompok yang dibuka bawaan: yang terbesar di antara yang bisa
   dibuka-tutup (kelompok sudah urut dari terbesar). */
export const defaultOpenKey = (groups) => groups.find(isCollapsible)?.key ?? null

export const WALLET_KIND_LABEL = { bank: 'Bank', ewallet: 'E-wallet', tunai: 'Tunai', paylater: 'Paylater' }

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

/* accounts: [{ id, name, kind, balance }] → [{ key, label, total, items: [{ id, name, kind, amount }] }]
   Wallet paylater tidak ikut: tagihannya punya kartu sendiri (`paylaterRows`), bukan saldo. */
export function groupWallets(accounts = []) {
  return bucket(foldInduk(cashAccounts(accounts)), (r) => r.kind ?? 'lainnya', (k) => WALLET_KIND_LABEL[k] ?? 'Lainnya')
}

/* Wallet berkantong (induk + kantongnya) tampil sebagai SATU baris:
   nama induknya, jumlah kantong di keterangan, di jenis wallet induknya. Totalnya tetap sama. */
export function foldInduk(accounts) {
  return groupByInduk(accounts).map((e) => {
    if (e.type === 'wallet') {
      const a = e.wallet
      return { id: a.id, name: a.name, kind: a.kind, amount: Number(a.balance) || 0 }
    }
    return {
      id: `induk:${e.key}`,
      name: e.name,
      kind: e.main.kind,
      amount: e.total,
      sub: `${e.items.length} kantong`,
      /* Isi kelompok (Utama lebih dulu) supaya barisnya bisa dibuka di rincian Total Kekayaan. */
      children: e.items.map((a) => ({
        id: a.id,
        name: kantongName(a, e.name),
        markName: a.name,
        kind: a.kind,
        amount: Number(a.balance) || 0,
        sub: e.main.id === a.id ? 'Utama' : 'Kantong',
      })),
    }
  })
}

/* Hanya aset yang benar-benar dimiliki (qty > 0), sama dengan yang dijumlah
   `totalOf`, supaya total kelompok selalu cocok dengan angka di atasnya. */
export function groupHoldings(holdings = []) {
  const rows = holdings.filter((h) => h.qty > 0).map((h) => {
    const jenis = SUBTYPE_LABEL[h.subtype] ?? (isAsetFisik(h) ? TYPE_LABEL[h.type] : null)
    return {
      id: h.id,
      name: h.name,
      type: h.type,
      provider: h.provider,
      sub: [jenis, qtyText(h)].filter(Boolean).join(' \u00B7 '),
      amount: Number(h.value) || 0,
      group: groupKeyOf(h) ?? 'lainnya',
    }
  })
  return bucket(rows, (r) => r.group, (k) => (k === 'aset-fisik' ? 'Aset fisik' : TYPE_LABEL[k] ?? 'Lainnya'))
}
