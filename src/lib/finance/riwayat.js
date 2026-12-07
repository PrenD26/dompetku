/* Logika murni halaman Riwayat (tanpa React/DOM) supaya bisa diuji lewat Node
   (`npm run test:riwayat`). Semua fungsi menerima "item" yang sama dengan yang
   dirender daftar: transaksi dengan `type` = `kind` ('pemasukan' | 'pengeluaran'
   | 'transfer'), atau trade dengan `type` = 'investasi'. */
import { newestFirst, timeLabel } from '../util/dates.js'

const norm = (s) => String(s ?? '').toLowerCase()
const num = (v) => Number(v) || 0

/* Baris yang tidak boleh diubah massal / diduplikat dari daftar: trade
   investasi dan transfer tabungan bersama (sama dengan `locked` di TxRow). */
export const isLocked = (x) =>
  x.type === 'investasi' || (x.kind === 'transfer' && Boolean(x.group_id || !x.to_account_id))

/* Boleh dipilih untuk aksi massal: transaksi biasa yang sudah ada di server. */
export const isSelectable = (x) => !isLocked(x) && !x.pending

/* Arus kas sebuah item. Investasi hanya dihitung bila pengguna menyalakan
   "hitung investasi sebagai arus kas" dan trade-nya terhubung ke wallet —
   aturan yang sama dengan `categorySummary`. */
export function flowOf(x, countInv) {
  if (x.type === 'investasi') {
    return countInv && x.account_id ? (x.kind === 'jual' ? 'pemasukan' : 'pengeluaran') : 'investasi'
  }
  return x.type
}

/* Nominal arus kas item (selalu positif), mengikuti `categorySummary`:
   beli = nominal + biaya, jual = nominal - biaya. */
export function flowAmount(x) {
  if (x.type === 'investasi') {
    return x.kind === 'jual' ? num(x.amount) - num(x.fee) : num(x.amount) + num(x.fee)
  }
  return num(x.amount)
}

/* Jumlah, total masuk, dan total keluar sekumpulan item. Transfer dan
   investasi yang tidak dihitung sebagai arus kas tidak masuk ke total. */
export function totalsOf(items, countInv) {
  let masuk = 0
  let keluar = 0
  for (const x of items) {
    const f = flowOf(x, countInv)
    if (f === 'pemasukan') masuk += flowAmount(x)
    else if (f === 'pengeluaran') keluar += flowAmount(x)
  }
  return { count: items.length, masuk, keluar, net: masuk - keluar }
}

/* Cocokkan kata kunci ke catatan, kategori, wallet, nama investasi, jenis, dan
   nominal. Semua kata harus cocok (AND). Kata angka juga dicocokkan ke nominal
   tanpa pemisah ribuan ("50.000" dan "50000" sama). */
function matchesQuery(x, q, names) {
  const tokens = norm(q).trim().split(/\s+/).filter((t) => t && t !== 'rp')
  if (!tokens.length) return true
  const hay = norm([
    x.note,
    names.cat?.[x.category_id],
    names.wallet?.[x.account_id],
    names.wallet?.[x.to_account_id],
    names.inv?.[x.investment_id],
    x.type,
    x.type === 'investasi' ? x.kind : '',
  ].filter(Boolean).join(' '))
  const amount = String(Math.round(num(x.amount)))
  return tokens.every((t) => {
    if (hay.includes(t)) return true
    const digits = t.replace(/[.,]/g, '')
    return /^\d+$/.test(digits) && amount.includes(digits)
  })
}

/* Terapkan semua filter Riwayat. `f`:
     kind, catFilter, walletFilter, dayFilter, query, minAmt, maxAmt,
     dateFrom, dateTo (YYYY-MM-DD, batas inklusif), countInv.
   Filter kosong ('' / null / undefined) tidak berlaku. */
export function applyFilters(items, f, names = {}) {
  const min = f.minAmt === '' || f.minAmt == null ? null : num(f.minAmt)
  const max = f.maxAmt === '' || f.maxAmt == null ? null : num(f.maxAmt)
  return items.filter((x) => {
    if (f.kind && f.kind !== 'semua') {
      const flow = flowOf(x, f.countInv)
      if (!(flow === f.kind || (f.kind === 'investasi' && x.type === 'investasi'))) return false
    }
    if (f.catFilter) {
      if (x.type === 'investasi' || x.type === 'transfer' || x.category_id !== f.catFilter) return false
    }
    if (f.walletFilter && x.account_id !== f.walletFilter && x.to_account_id !== f.walletFilter) return false
    if (f.dayFilter && x.occurred_on !== f.dayFilter) return false
    if (f.dateFrom && x.occurred_on < f.dateFrom) return false
    if (f.dateTo && x.occurred_on > f.dateTo) return false
    if (min !== null && num(x.amount) < min) return false
    if (max !== null && num(x.amount) > max) return false
    return matchesQuery(x, f.query, names)
  })
}

/* Berapa filter "lanjutan" (di luar jenis & hari) yang sedang aktif — untuk
   menyalakan ikon filter dan angka penanda. */
export function activeFilterCount(f) {
  return [f.catFilter, f.walletFilter, f.dateFrom || f.dateTo, f.minAmt !== '' && f.minAmt != null || f.maxAmt !== '' && f.maxAmt != null]
    .filter(Boolean).length
}

/* Kelompokkan item (sudah terurut) per tanggal, lengkap dengan subtotal hari. */
export function groupWithTotals(items, countInv) {
  const groups = []
  for (const x of items) {
    const last = groups[groups.length - 1]
    if (last && last.date === x.occurred_on) last.rows.push(x)
    else groups.push({ date: x.occurred_on, rows: [x] })
  }
  for (const g of groups) g.totals = totalsOf(g.rows, countInv)
  return groups
}

/* Item untuk rincian satu kategori. Baris investasi ('__inv_beli'/'__inv_jual')
   berasal dari `trades`, bukan `txs` — dulu rinciannya selalu kosong. */
export function detailItems({ txs, trades, cd }) {
  const key = cd.category_id
  const list = key === '__inv_beli' || key === '__inv_jual'
    ? trades
        .filter((t) => t.account_id && t.kind === (key === '__inv_beli' ? 'beli' : 'jual'))
        .map((t) => ({ ...t, type: 'investasi' }))
    : txs
        .filter((t) => t.kind === cd.kind && (t.category_id ?? null) === (key ?? null))
        .map((t) => ({ ...t, type: t.kind }))
  return list.sort(newestFirst)
}

/* Total satu kategori per bulan, `n` bulan berakhir di `endMonth` (YYYY-MM-01).
   Hasil berurutan dari yang terlama. */
export function categoryTrend({ txs, trades, cd, endMonth, n = 6 }) {
  const [y, m] = endMonth.split('-').map(Number)
  const months = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1)
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  const totals = Object.fromEntries(months.map((k) => [k, 0]))
  for (const x of detailItems({ txs, trades, cd })) {
    const k = x.occurred_on.slice(0, 7)
    if (k in totals) totals[k] += x.type === 'investasi' ? flowAmount(x) : num(x.amount)
  }
  return months.map((k) => ({ month: k + '-01', total: totals[k] }))
}

/* Garis per kategori untuk grafik multi-garis di tab Analisis: total tiap
   kategori per bulan, `n` bulan berakhir di `endMonth` (YYYY-MM-01), terlama
   dulu. Hanya `top` kategori terbesar (menurut total seluruh rentang) yang
   jadi garis sendiri; sisanya dijumlah jadi satu garis "Lainnya" (`rest`).
   Perhitungannya sama dengan `categorySummary`: beli/jual investasi hanya ikut
   bila `includeInv`. `key` = id kategori sebagai teks ('' = tanpa kategori),
   untuk kunci React dan sorotan; `category_id` dipakai untuk membuka rincian. */
export function categoryLines({ txs, trades = [], kind, endMonth, n = 6, includeInv = false, top = 5 }) {
  const [y, m] = endMonth.split('-').map(Number)
  const keys = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1)
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  const at = Object.fromEntries(keys.map((k, i) => [k, i]))
  const by = new Map()
  const add = (id, month, v) => {
    const i = at[month.slice(0, 7)]
    if (i == null) return
    if (!by.has(id)) by.set(id, Array(n).fill(0))
    by.get(id)[i] += v
  }
  for (const t of txs) if (t.kind === kind) add(String(t.category_id ?? ''), t.occurred_on, num(t.amount))
  if (includeInv) {
    for (const t of trades) {
      if (!t.account_id) continue
      const buy = t.kind === 'beli'
      if ((buy ? 'pengeluaran' : 'pemasukan') !== kind) continue
      add(buy ? '__inv_beli' : '__inv_jual', t.occurred_on, buy ? num(t.amount) + num(t.fee) : num(t.amount) - num(t.fee))
    }
  }
  const rows = [...by].map(([key, values]) => ({
    key, category_id: key === '' ? null : key, values, total: values.reduce((a, b) => a + b, 0),
  })).filter((r) => r.total > 0).sort((a, b) => b.total - a.total)
  const series = rows.slice(0, top)
  const rest = rows.slice(top)
  if (rest.length) {
    series.push({
      key: '__lainnya', category_id: null, rest: true, count: rest.length,
      values: keys.map((_, i) => rest.reduce((a, r) => a + r.values[i], 0)),
      total: rest.reduce((a, r) => a + r.total, 0),
    })
  }
  return { months: keys.map((k) => k + '-01'), series }
}

const JENIS = { pemasukan: 'Pemasukan', pengeluaran: 'Pengeluaran', transfer: 'Transfer', investasi: 'Investasi' }
export const CSV_HEADER = ['Tanggal', 'Jam', 'Jenis', 'Kategori', 'Keterangan', 'Wallet', 'Wallet tujuan', 'Nominal']

/* Baris CSV untuk `downloadCsv`. Nominal selalu positif (tanpa tanda): sel yang
   diawali '-' akan diberi apostrof oleh `esc` di lib/csv.js, jadi arah uang
   dibawa kolom Jenis. Urutan tanggal naik, seperti buku besar. */
export function csvRows(items, names = {}) {
  return [...items]
    .sort((a, b) => -newestFirst(a, b))
    .map((x) => {
      const trade = x.type === 'investasi'
      const jenis = trade ? `Investasi (${x.kind})` : JENIS[x.type] ?? x.type
      return [
        x.occurred_on,
        trade ? '' : timeLabel(x.occurred_time),
        jenis,
        trade ? '' : names.cat?.[x.category_id] ?? '',
        trade ? names.inv?.[x.investment_id] ?? '' : x.note ?? '',
        names.wallet?.[x.account_id] ?? '',
        trade ? '' : names.wallet?.[x.to_account_id] ?? '',
        Math.round(num(x.amount)),
      ]
    })
}

/* Efek penghapusan sekumpulan transaksi pada saldo tiap wallet. Dipakai
   Dashboard untuk menolak hapus massal yang membuat saldo minus — aturannya
   sama dengan `remove()` satu baris. */
export function deleteEffects(rows) {
  const delta = {}
  const add = (id, v) => { if (id) delta[id] = (delta[id] ?? 0) + v }
  for (const t of rows) {
    const a = num(t.amount)
    if (t.kind === 'pemasukan') add(t.account_id, -a)
    else if (t.kind === 'pengeluaran') add(t.account_id, a)
    else if (t.kind === 'transfer') { add(t.account_id, a); add(t.to_account_id, -a) }
  }
  return delta
}
