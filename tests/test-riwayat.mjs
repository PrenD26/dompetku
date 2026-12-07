import assert from 'node:assert/strict'
import {
  activeFilterCount, applyFilters, categoryLines, categoryTrend, csvRows, deleteEffects, detailItems,
  flowAmount, groupWithTotals, isSelectable, totalsOf,
} from '../src/lib/finance/riwayat.js'
import { clock, newestFirst } from '../src/lib/util/dates.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

const tx = (id, kind, amount, on, extra = {}) => ({
  id, kind, type: kind, amount, occurred_on: on, created_at: on + 'T10:00:00Z', account_id: 'w1', ...extra,
})
const trade = (id, kind, amount, on, extra = {}) => ({
  id, kind, type: 'investasi', amount, fee: 0, occurred_on: on, created_at: on + 'T11:00:00Z',
  account_id: 'w1', investment_id: 'i1', ...extra,
})
const names = {
  cat: { c1: 'Makan', c2: 'Gaji' },
  wallet: { w1: 'BCA', w2: 'Dana' },
  inv: { i1: 'BBCA' },
}
const items = [
  tx('a', 'pengeluaran', 25000, '2026-11-03', { category_id: 'c1', note: 'Mie ayam' }),
  tx('b', 'pemasukan', 5000000, '2026-11-01', { category_id: 'c2', note: 'Gaji November' }),
  tx('c', 'transfer', 100000, '2026-11-05', { to_account_id: 'w2' }),
  tx('d', 'pengeluaran', 80000, '2026-11-05', { account_id: 'w2', category_id: 'c1' }),
  trade('e', 'beli', 1000000, '2026-11-10', { fee: 2500 }),
  trade('f', 'jual', 500000, '2026-11-12', { fee: 1000 }),
]
const base = { kind: 'semua', countInv: false }
const ids = (arr) => arr.map((x) => x.id).join('')

check('tanpa filter: semua item lolos', () => {
  assert.equal(applyFilters(items, base, names).length, 6)
})

check('filter jenis keluar tanpa hitung investasi: investasi tidak ikut', () => {
  assert.equal(ids(applyFilters(items, { ...base, kind: 'pengeluaran' }, names)), 'ad')
})

check('filter jenis keluar dengan hitung investasi: beli ikut', () => {
  assert.equal(ids(applyFilters(items, { kind: 'pengeluaran', countInv: true }, names)), 'ade')
})

check('filter jenis investasi: semua trade', () => {
  assert.equal(ids(applyFilters(items, { ...base, kind: 'investasi' }, names)), 'ef')
})

check('filter kategori mengabaikan transfer & investasi', () => {
  assert.equal(ids(applyFilters(items, { ...base, catFilter: 'c1' }, names)), 'ad')
})

check('filter wallet: cocok di wallet asal maupun tujuan transfer', () => {
  assert.equal(ids(applyFilters(items, { ...base, walletFilter: 'w2' }, names)), 'cd')
  assert.equal(ids(applyFilters(items, { ...base, walletFilter: 'w1' }, names)), 'abcef')
})

check('filter hari', () => {
  assert.equal(ids(applyFilters(items, { ...base, dayFilter: '2026-11-05' }, names)), 'cd')
})

check('rentang tanggal inklusif, boleh sebelah saja', () => {
  assert.equal(ids(applyFilters(items, { ...base, dateFrom: '2026-11-03', dateTo: '2026-11-05' }, names)), 'acd')
  assert.equal(ids(applyFilters(items, { ...base, dateFrom: '2026-11-10' }, names)), 'ef')
  assert.equal(ids(applyFilters(items, { ...base, dateTo: '2026-11-01' }, names)), 'b')
})

check('rentang nominal: 0 dihitung sebagai batas, kosong tidak berlaku', () => {
  assert.equal(ids(applyFilters(items, { ...base, minAmt: '100000' }, names)), 'bcef')
  assert.equal(ids(applyFilters(items, { ...base, maxAmt: '80000' }, names)), 'ad')
  assert.equal(ids(applyFilters(items, { ...base, minAmt: '', maxAmt: '' }, names)).length, 6)
  assert.equal(ids(applyFilters(items, { ...base, minAmt: 25000, maxAmt: 25000 }, names)), 'a')
})

check('cari: catatan, kategori, wallet, investasi, nominal', () => {
  assert.equal(ids(applyFilters(items, { ...base, query: 'mie' }, names)), 'a')
  assert.equal(ids(applyFilters(items, { ...base, query: 'makan' }, names)), 'ad')
  assert.equal(ids(applyFilters(items, { ...base, query: 'dana' }, names)), 'cd')
  assert.equal(ids(applyFilters(items, { ...base, query: 'bbca' }, names)), 'ef')
  assert.equal(ids(applyFilters(items, { ...base, query: '25.000' }, names)), 'a')
  assert.equal(ids(applyFilters(items, { ...base, query: 'Rp 80000' }, names)), 'd')
})

check('cari: semua kata harus cocok', () => {
  assert.equal(ids(applyFilters(items, { ...base, query: 'makan dana' }, names)), 'd')
  assert.equal(ids(applyFilters(items, { ...base, query: 'makan zzz' }, names)), '')
})

check('cari: kata kosong / hanya "rp" tidak memfilter', () => {
  assert.equal(applyFilters(items, { ...base, query: '  ' }, names).length, 6)
  assert.equal(applyFilters(items, { ...base, query: 'rp' }, names).length, 6)
})

check('totalsOf: transfer & investasi (bila tak dihitung) diabaikan', () => {
  const t = totalsOf(items, false)
  assert.deepEqual(t, { count: 6, masuk: 5000000, keluar: 105000, net: 4895000 })
})

check('totalsOf: investasi dihitung dengan biaya (beli +fee, jual -fee)', () => {
  const t = totalsOf(items, true)
  assert.equal(t.keluar, 105000 + 1002500)
  assert.equal(t.masuk, 5000000 + 499000)
})

check('flowAmount trade', () => {
  assert.equal(flowAmount(items[4]), 1002500)
  assert.equal(flowAmount(items[5]), 499000)
})

check('groupWithTotals: per tanggal + subtotal hari', () => {
  const sorted = [...items].sort((a, b) => b.occurred_on.localeCompare(a.occurred_on))
  const g = groupWithTotals(sorted, false)
  assert.deepEqual(g.map((x) => x.date), ['2026-11-12', '2026-11-10', '2026-11-05', '2026-11-03', '2026-11-01'])
  const d5 = g.find((x) => x.date === '2026-11-05')
  assert.equal(d5.rows.length, 2)
  assert.equal(d5.totals.keluar, 80000)
  assert.equal(d5.totals.masuk, 0)
})

check('activeFilterCount', () => {
  assert.equal(activeFilterCount({}), 0)
  assert.equal(activeFilterCount({ catFilter: 'c1', walletFilter: 'w1' }), 2)
  assert.equal(activeFilterCount({ dateFrom: '2026-11-01', dateTo: '2026-11-30' }), 1)
  assert.equal(activeFilterCount({ minAmt: '1000', maxAmt: '5000' }), 1)
  assert.equal(activeFilterCount({ minAmt: '', maxAmt: '' }), 0)
})

check('detailItems: kategori biasa, termasuk tanpa kategori (null/undefined)', () => {
  const txs = items.filter((x) => x.type !== 'investasi')
  assert.equal(ids(detailItems({ txs, trades: [], cd: { kind: 'pengeluaran', category_id: 'c1' } })), 'da')
  const noCat = [tx('z', 'pengeluaran', 1000, '2026-11-02')]
  assert.equal(detailItems({ txs: noCat, trades: [], cd: { kind: 'pengeluaran', category_id: null } }).length, 1)
})

check('detailItems: baris investasi berasal dari trades (bug lama: kosong)', () => {
  const trades = items.filter((x) => x.type === 'investasi')
  const beli = detailItems({ txs: [], trades, cd: { kind: 'pengeluaran', category_id: '__inv_beli' } })
  assert.equal(ids(beli), 'e')
  assert.equal(beli[0].type, 'investasi')
  assert.equal(ids(detailItems({ txs: [], trades, cd: { kind: 'pemasukan', category_id: '__inv_jual' } })), 'f')
})

check('detailItems: trade tanpa wallet tidak ikut (tidak dihitung sebagai arus kas)', () => {
  const trades = [trade('g', 'beli', 1000, '2026-11-01', { account_id: null })]
  assert.equal(detailItems({ txs: [], trades, cd: { kind: 'pengeluaran', category_id: '__inv_beli' } }).length, 0)
})

check('categoryTrend: 6 bulan berakhir di bulan terpilih, lintas tahun', () => {
  const txs = [
    tx('1', 'pengeluaran', 100, '2026-11-02', { category_id: 'c1' }),
    tx('2', 'pengeluaran', 50, '2026-11-20', { category_id: 'c1' }),
    tx('3', 'pengeluaran', 70, '2026-09-10', { category_id: 'c1' }),
    tx('4', 'pengeluaran', 999, '2026-09-10', { category_id: 'c2' }),
    tx('5', 'pengeluaran', 30, '2026-06-30', { category_id: 'c1' }), // di luar jendela
  ]
  const t = categoryTrend({ txs, trades: [], cd: { kind: 'pengeluaran', category_id: 'c1' }, endMonth: '2026-11-01' })
  assert.deepEqual(t.map((x) => x.month), ['2026-06-01', '2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01'].slice(0, 6))
  assert.deepEqual(t.map((x) => x.total), [30, 0, 0, 70, 0, 150])
  const jan = categoryTrend({ txs: [], trades: [], cd: { kind: 'pengeluaran', category_id: 'c1' }, endMonth: '2026-02-01', n: 4 })
  assert.deepEqual(jan.map((x) => x.month), ['2025-11-01', '2025-12-01', '2026-01-01', '2026-02-01'])
})

check('categoryTrend investasi memakai nominal ± biaya', () => {
  const trades = [trade('e', 'beli', 1000000, '2026-11-10', { fee: 2500 })]
  const t = categoryTrend({ txs: [], trades, cd: { kind: 'pengeluaran', category_id: '__inv_beli' }, endMonth: '2026-11-01', n: 2 })
  assert.equal(t[1].total, 1002500)
})

check('csvRows: urut tanggal naik, nominal positif, kolom sesuai header', () => {
  const rows = csvRows(items, names)
  assert.equal(rows.length, 6)
  assert.equal(rows[0][0], '2026-11-01')
  assert.ok(rows.every((r) => r.length === 8 && r[7] >= 0))
  const mie = rows.find((r) => r[4] === 'Mie ayam')
  assert.deepEqual(mie, ['2026-11-03', '', 'Pengeluaran', 'Makan', 'Mie ayam', 'BCA', '', 25000])
  const tf = rows.find((r) => r[2] === 'Transfer')
  assert.equal(tf[5], 'BCA'); assert.equal(tf[6], 'Dana')
  const inv = rows.find((r) => r[2] === 'Investasi (beli)')
  assert.equal(inv[4], 'BBCA')
})

check('csvRows: jam ditulis HH:MM, kosong bila transaksi lama tanpa jam', () => {
  const rows = csvRows([
    tx('h', 'pengeluaran', 1000, '2026-11-02', { occurred_time: '09:05:00', note: 'Pagi' }),
    tx('n', 'pengeluaran', 2000, '2026-11-02', { note: 'Tanpa jam' }),
    trade('i', 'beli', 3000, '2026-11-02', { occurred_time: '16:45:00' }),
  ])
  assert.equal(rows.find((r) => r[4] === 'Pagi')[1], '09:05')
  assert.equal(rows.find((r) => r[4] === 'Tanpa jam')[1], '')
  assert.equal(rows.find((r) => r[2] === 'Investasi (beli)')[1], '16:45')
})

check('deleteEffects: efek per wallet', () => {
  const d = deleteEffects([
    tx('1', 'pemasukan', 100, '2026-11-01'),
    tx('2', 'pengeluaran', 30, '2026-11-01'),
    tx('3', 'transfer', 50, '2026-11-01', { to_account_id: 'w2' }),
  ])
  assert.deepEqual(d, { w1: -100 + 30 + 50, w2: -50 })
})

check('isSelectable: transaksi biasa saja', () => {
  assert.equal(isSelectable(items[0]), true)
  assert.equal(isSelectable(items[4]), false)
  assert.equal(isSelectable({ ...items[2], to_account_id: null }), false)
  assert.equal(isSelectable({ ...items[2], group_id: 'g' }), false)
  assert.equal(isSelectable({ ...items[0], pending: true }), false)
})

check('urutan: jam terbaru dulu, transaksi tanpa jam di bawahnya', () => {
  const rows = [
    tx('a', 'pengeluaran', 1, '2026-11-05', { occurred_time: '09:00:00', created_at: '2026-11-05T09:00:00Z' }),
    tx('b', 'pengeluaran', 1, '2026-11-05', { occurred_time: '15:30:00', created_at: '2026-11-05T08:00:00Z' }),
    tx('c', 'pengeluaran', 1, '2026-11-05', { created_at: '2026-11-05T16:00:00Z' }),
  ]
  assert.equal(ids([...rows].sort(newestFirst)), 'bac')
})

check('urutan: tanggal tetap lebih dulu daripada jam', () => {
  const rows = [
    tx('a', 'pengeluaran', 1, '2026-11-04', { occurred_time: '23:00:00' }),
    tx('b', 'pengeluaran', 1, '2026-11-05', { occurred_time: '01:00:00' }),
  ]
  assert.equal(ids(rows.sort(newestFirst)), 'ba')
})

check('clock: selalu dua digit, tengah malam 00:00', () => {
  assert.equal(clock(new Date(2026, 0, 1, 0, 5)), '00:05')
  assert.equal(clock(new Date(2026, 0, 1, 23, 59)), '23:59')
})

check('categoryLines: top kategori jadi garis, sisanya digabung "Lainnya"', () => {
  const rows = [
    tx('a', 'pengeluaran', 100, '2026-10-05', { category_id: 'c1' }),
    tx('b', 'pengeluaran', 300, '2026-11-05', { category_id: 'c1' }),
    tx('c', 'pengeluaran', 50, '2026-11-06', { category_id: 'c2' }),
    tx('d', 'pengeluaran', 20, '2026-11-07', { category_id: 'c3' }),
    tx('e', 'pengeluaran', 30, '2026-10-07'),
    tx('f', 'pemasukan', 999, '2026-11-01', { category_id: 'c9' }),
    tx('g', 'pengeluaran', 777, '2026-08-01', { category_id: 'c1' }),
  ]
  const r = categoryLines({ txs: rows, kind: 'pengeluaran', endMonth: '2026-11-01', n: 2, top: 2 })
  assert.deepEqual(r.months, ['2026-10-01', '2026-11-01'])
  assert.deepEqual(r.series.map((s) => s.key), ['c1', 'c2', '__lainnya'])
  assert.deepEqual(r.series[0].values, [100, 300], 'bulan di luar rentang tidak ikut')
  const rest = r.series[2]
  assert.equal(rest.rest, true)
  assert.equal(rest.count, 2)
  assert.deepEqual(rest.values, [30, 20], 'tanpa kategori + c3')
  assert.equal(categoryLines({ txs: rows, kind: 'pemasukan', endMonth: '2026-11-01', n: 2 }).series.length, 1)
  assert.equal(r.series.find((s) => s.key === 'c2').category_id, 'c2')
})

check('categoryLines: investasi hanya ikut bila diminta, beli = keluar, jual = masuk', () => {
  const trades = [
    trade('t1', 'beli', 1000, '2026-11-02', { fee: 10 }),
    trade('t2', 'jual', 500, '2026-11-03', { fee: 5 }),
    trade('t3', 'beli', 777, '2026-11-04', { account_id: null }),
  ]
  const off = categoryLines({ txs: [], trades, kind: 'pengeluaran', endMonth: '2026-11-01', n: 1 })
  assert.equal(off.series.length, 0)
  const keluar = categoryLines({ txs: [], trades, kind: 'pengeluaran', endMonth: '2026-11-01', n: 1, includeInv: true })
  assert.deepEqual(keluar.series.map((s) => [s.key, s.values[0]]), [['__inv_beli', 1010]])
  const masuk = categoryLines({ txs: [], trades, kind: 'pemasukan', endMonth: '2026-11-01', n: 1, includeInv: true })
  assert.deepEqual(masuk.series.map((s) => [s.key, s.values[0]]), [['__inv_jual', 495]])
})

console.log(`\n${n} tes lolos`)
