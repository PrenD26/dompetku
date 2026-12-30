/* Laporan bulanan. Jalankan: `node tests/test-laporan.mjs` */
import assert from 'node:assert/strict'
import { geserBulan, laporanBulanan, laporanTahunan } from '../src/lib/finance/laporan.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }
const tx = (id, kind, amount, on, extra = {}) => ({
  id, kind, amount, occurred_on: on, account_id: 'w1', ...extra,
})
const trade = (id, kind, amount, on, extra = {}) => ({
  id, kind, amount, fee: 0, occurred_on: on, account_id: 'w1', investment_id: 'i1', ...extra,
})

const categories = [
  { id: 'c1', kind: 'pengeluaran', name: 'Makan' },
  { id: 'c2', kind: 'pengeluaran', name: 'Transport' },
  { id: 'c3', kind: 'pengeluaran', name: 'Hiburan' },
  { id: 'c4', kind: 'pengeluaran', name: 'Kopi' },
  { id: 'c5', kind: 'pemasukan', name: 'Gaji' },
  { id: 'c6', kind: 'pengeluaran', name: 'Kategori arsip', archived_at: '2026-01-01' },
  { id: 'c7', kind: 'pengeluaran', name: 'Belanja' },
]
const groups = [
  { id: 'g2', kind: 'pengeluaran', name: 'Keinginan', position: 1 },
  { id: 'g1', kind: 'pengeluaran', name: 'Kebutuhan', position: 0 },
]
const map = [
  { category_id: 'c1', group_id: 'g1' },
  { category_id: 'c2', group_id: 'g1' },
  { category_id: 'c3', group_id: 'g2' },
  { category_id: 'c4', group_id: 'g2' },
]

const txs = [
  tx('1', 'pemasukan', 10000000, '2026-12-01', { category_id: 'c5' }),
  tx('2', 'pengeluaran', 2000000, '2026-12-03', { category_id: 'c1' }),
  tx('3', 'pengeluaran', 1000000, '2026-12-04', { category_id: 'c2' }),
  tx('4', 'pengeluaran', 500000, '2026-12-05', { category_id: 'c3' }),
  tx('5', 'pengeluaran', 300000, '2026-12-06', { category_id: 'c4' }),
  tx('6', 'pengeluaran', 200000, '2026-12-07', { category_id: 'c6' }),
  tx('7', 'transfer', 999999, '2026-12-08', { to_account_id: 'w2' }),
  tx('8', 'pemasukan', 8000000, '2026-11-01', { category_id: 'c5' }),
  tx('9', 'pengeluaran', 1000000, '2026-11-03', { category_id: 'c1' }),
  tx('10', 'pengeluaran', 2000000, '2026-11-04', { category_id: 'c2' }),
]
const trades = [
  trade('t1', 'beli', 500000, '2026-12-10', { fee: 1000 }),
  trade('t2', 'jual', 400000, '2026-12-11', { fee: 500 }),
  trade('t3', 'beli', 777000, '2026-12-12', { account_id: null }),
]

check('geserBulan: mundur lintas tahun dan menerima YYYY-MM', () => {
  assert.equal(geserBulan('2026-01-01', -1), '2025-12-01')
  assert.equal(geserBulan('2026-12-01', 1), '2027-01-01')
  assert.equal(geserBulan('2026-03', 1), '2026-04-01')
  assert.equal(geserBulan('2026-12-01', -12), '2025-12-01')
})

check('ringkasan bulan: transfer dan investasi tidak ikut, kategori arsip ikut', () => {
  const r = laporanBulanan({ txs, trades, categories, month: '2026-12-01', now: new Date(2026, 11, 20) })
  assert.equal(r.month, '2026-12-01')
  assert.equal(r.prevMonth, '2026-11-01')
  assert.equal(r.empty, false)
  assert.equal(r.income, 10000000)
  assert.equal(r.expense, 4000000)
  assert.equal(r.net, 6000000)
  assert.equal(r.prevIncome, 8000000)
  assert.equal(r.prevExpense, 3000000)
  assert.equal(r.prevNet, 5000000)
  assert.equal(r.savingPct, 60)
  assert.deepEqual(r.bandingKeluar, { diff: 1000000, pct: 33, type: 'up' })
  assert.deepEqual(r.bandingMasuk, { diff: 2000000, pct: 25, type: 'up' })
})

check('urutan kategori, persen, perubahan, dan tiga teratas', () => {
  const r = laporanBulanan({ txs, trades, categories, month: '2026-12-01', now: new Date(2026, 11, 20) })
  assert.deepEqual(r.katKeluar.map((x) => x.name), ['Makan', 'Transport', 'Hiburan', 'Kopi', 'Kategori arsip'])
  assert.deepEqual(r.katKeluar.map((x) => x.pct), [50, 25, 13, 8, 5])
  const transport = r.katKeluar.find((x) => x.name === 'Transport')
  assert.deepEqual(transport.change, { type: 'down', diff: -1000000, pct: 50 })
  assert.equal(r.katKeluar.find((x) => x.name === 'Makan').change.type, 'up')
  assert.equal(r.katMasuk.length, 1)
  assert.equal(r.katMasuk[0].name, 'Gaji')
  assert.equal(r.teratas.length, 3)
  assert.deepEqual(r.teratas.map((x) => x.name), ['Makan', 'Transport', 'Hiburan'])
  assert.equal(r.teratas[0].category_id, 'c1')
})

check('grup: kategori tanpa grup masuk Tanpa grup, potongan donat memakai total', () => {
  const r = laporanBulanan({ txs, trades, categories, grupGroups: groups, grupMap: map, month: '2026-12-01' })
  assert.equal(r.kelompok.pakaiGrup, true)
  assert.equal(r.kelompok.total, 4000000)
  assert.deepEqual(r.kelompok.rows.map((x) => [x.name, x.total, x.pct]), [
    ['Kebutuhan', 3000000, 75],
    ['Keinginan', 800000, 20],
    ['Tanpa grup', 200000, 5],
  ])
  assert.equal(r.kelompok.rows.reduce((s, x) => s + x.total, 0), r.expense)
  assert.ok(r.kelompok.rows.every((x) => x.key && x.name))
})

check('tanpa grup: pakai potongan kategori', () => {
  const r = laporanBulanan({ txs, trades, categories, month: '2026-12-01' })
  assert.equal(r.kelompok.pakaiGrup, false)
  assert.equal(r.kelompok.rows.length, 5)
  assert.equal(r.kelompok.rows[0].name, 'Makan')
  assert.equal(r.kelompok.rows[4].name, 'Kategori arsip')
  assert.ok(r.kelompok.rows.every((x) => !x.other))
})

check('includeInv: beli/jual masuk dengan biaya dan punya nama sendiri', () => {
  const r = laporanBulanan({ txs, trades, categories, month: '2026-12-01', includeInv: true })
  assert.equal(r.expense, 4000000 + 501000)
  assert.equal(r.income, 10000000 + 399500)
  const beli = r.katKeluar.find((x) => x.category_id === '__inv_beli')
  assert.deepEqual([beli.name, beli.total, beli.bisaBuka], ['Investasi (beli)', 501000, false])
  const jual = r.katMasuk.find((x) => x.category_id === '__inv_jual')
  assert.deepEqual([jual.name, jual.total, jual.bisaBuka], ['Investasi (jual)', 399500, false])
})

check('bulan kosong: ringkas, tanpa sorotan dan tanpa pembanding', () => {
  const r = laporanBulanan({ txs: [], trades: [], categories, month: '2026-06-01' })
  assert.equal(r.empty, true)
  assert.equal(r.income, 0)
  assert.equal(r.expense, 0)
  assert.equal(r.net, 0)
  assert.equal(r.savingPct, null)
  assert.equal(r.bandingKeluar, null)
  assert.equal(r.bandingMasuk, null)
  assert.deepEqual(r.kelompok.rows, [])
  assert.deepEqual(r.sorotan, [])
})

check('bulan tanpa pemasukan: rasio tabungan null, banding masuk null', () => {
  const onlyOut = [tx('o', 'pengeluaran', 50000, '2026-12-01', { category_id: 'c1' })]
  const r = laporanBulanan({ txs: onlyOut, categories, month: '2026-12-01' })
  assert.equal(r.savingPct, null)
  assert.equal(r.bandingMasuk, null)
  assert.equal(r.net, -50000)
})

check('sorotan: terbesar dan kenaikan terbesar tanpa data lain', () => {
  const r = laporanBulanan({ txs, categories, month: '2026-12-01', now: new Date(2026, 11, 20) })
  const ids = r.sorotan.map((x) => x.id)
  assert.ok(ids.includes('terbesar'))
  assert.ok(ids.includes('naik:c1'))
  assert.ok(r.sorotan.length <= 3)
  assert.ok(r.sorotan.every((x) => x.id && x.title && x.body && x.tone && x.icon))
})

check('sorotan anggaran hanya untuk bulan kalender berjalan dengan siklus kalender', () => {
  const now = new Date(2026, 11, 20)
  const over = laporanBulanan({
    txs, categories, month: '2026-12-01', now,
    budgets: [{ category_id: 'c1', amount: 1000000 }],
  })
  const budgetHit = over.sorotan.find((x) => x.id === 'anggaran-lewat:c1')
  assert.ok(budgetHit)
  assert.match(budgetHit.title, /terlampaui/)
  assert.match(budgetHit.body, /200% terpakai/)
  assert.match(budgetHit.body, /lebih Rp 1\.000\.000/)

  const near = laporanBulanan({
    txs, categories, month: '2026-12-01', now,
    budgets: [{ category_id: 'c1', amount: 1000000 }], spent: { c1: 900000 },
  })
  assert.ok(near.sorotan.some((x) => x.id === 'anggaran-hampir:c1' && /sisa Rp 100\.000/.test(x.body)))

  const otherCycle = laporanBulanan({
    txs, categories, month: '2026-12-01', now, paydayDay: 25,
    budgets: [{ category_id: 'c1', amount: 1000000 }],
  })
  assert.ok(!otherCycle.sorotan.some((x) => x.id.startsWith('anggaran-')))

  const pastMonth = laporanBulanan({
    txs, categories, month: '2026-11-01', now,
    budgets: [{ category_id: 'c1', amount: 1000000 }],
  })
  assert.ok(!pastMonth.sorotan.some((x) => x.id.startsWith('anggaran-')))
})

check('sorotan tujuan: hanya tujuan alokasi yang baru mencapai target di bulan itu', () => {
  const goals = [
    { id: 'goal1', name: 'Liburan', target_amount: 1000 },
    { id: 'goal2', name: 'Sudah selesai', target_amount: 1000 },
    { id: 'goal3', name: 'Lama', target_amount: 1000, account_id: 'w1' },
    { id: 'goal4', name: 'Ditarik', target_amount: 1000 },
  ]
  const goalEntries = [
    { goal_id: 'goal1', amount: 500, entry_date: '2026-11-10' },
    { goal_id: 'goal1', amount: 600, entry_date: '2026-12-05' },
    { goal_id: 'goal2', amount: 1200, entry_date: '2026-10-01' },
    { goal_id: 'goal2', amount: 100, entry_date: '2026-12-02' },
    { goal_id: 'goal3', amount: 500, entry_date: '2026-11-10' },
    { goal_id: 'goal3', amount: 600, entry_date: '2026-12-05' },
    { goal_id: 'goal4', amount: 500, entry_date: '2026-11-10' },
    { goal_id: 'goal4', amount: 1000, entry_date: '2026-12-01' },
    { goal_id: 'goal4', amount: -1000, entry_date: '2026-12-20' },
  ]
  const r = laporanBulanan({
    txs: [tx('x', 'pengeluaran', 1000, '2026-12-01', { category_id: 'c1' })],
    categories, goals, goalEntries, month: '2026-12-01', now: new Date(2026, 11, 20),
  })
  const goalHit = r.sorotan.find((x) => x.id === 'tujuan:goal1')
  assert.ok(goalHit)
  assert.match(goalHit.title, /Liburan selesai bulan ini/)
  assert.ok(!r.sorotan.some((x) => /goal2|goal3|goal4/.test(x.id)))
})

check('sorotan dibatasi paling banyak tiga', () => {
  const goals = [{ id: 'g', name: 'Liburan', target_amount: 1000 }]
  const goalEntries = [
    { goal_id: 'g', amount: 500, entry_date: '2026-11-10' },
    { goal_id: 'g', amount: 600, entry_date: '2026-12-05' },
  ]
  const r = laporanBulanan({
    txs, categories, goals, goalEntries, month: '2026-12-01', now: new Date(2026, 11, 20),
    budgets: [{ category_id: 'c1', amount: 1000 }],
  })
  assert.equal(r.sorotan.length, 3)
  assert.deepEqual(r.sorotan.map((x) => x.id.split(':')[0]), ['anggaran-lewat', 'tujuan', 'terbesar'])
})

check('bulan kosong tidak menampilkan sorotan tujuan', () => {
  const r = laporanBulanan({
    categories, goals: [{ id: 'g', name: 'Liburan', target_amount: 1000 }],
    goalEntries: [
      { goal_id: 'g', amount: 500, entry_date: '2026-11-10' },
      { goal_id: 'g', amount: 600, entry_date: '2026-12-05' },
    ],
    month: '2026-12-01', now: new Date(2026, 11, 20),
  })
  assert.equal(r.empty, true)
  assert.deepEqual(r.sorotan, [])
})

check('tahunan: total setahun sama dengan jumlah bulan, pembanding tahun lalu', () => {
  const r = laporanTahunan({ txs, trades, categories, year: 2026, now: new Date(2026, 11, 20) })
  assert.equal(r.year, 2026)
  assert.equal(r.prevYear, 2025)
  assert.equal(r.months.length, 12)
  assert.equal(r.income, 18000000)
  assert.equal(r.expense, 7000000)
  assert.equal(r.net, 11000000)
  assert.equal(r.savingPct, 61)
  assert.equal(r.months.reduce((s, m) => s + m.expense, 0), r.expense)
  assert.equal(r.months.reduce((s, m) => s + m.income, 0), r.income)
  assert.equal(r.prevIncome, 0)
  assert.equal(r.prevExpense, 0)
  assert.equal(r.bandingKeluar, null)
  assert.deepEqual(r.teratas.map((x) => x.name), ['Makan', 'Transport', 'Hiburan'])
})

check('tahunan: bulan setahun berjalan berhenti di bulan ini, tahun lalu 12 bulan', () => {
  const cur = laporanTahunan({ txs, categories, year: 2026, now: new Date(2026, 5, 10) })
  assert.equal(cur.months.length, 6)
  assert.equal(cur.months[5].month, '2026-06-01')
  assert.equal(cur.empty, true)
  assert.equal(cur.income, 0)
  const past = laporanTahunan({ txs, categories, year: 2025, now: new Date(2026, 5, 10) })
  assert.equal(past.months.length, 12)
  assert.equal(past.empty, true)
  assert.deepEqual(past.sorotan, [])
})

check('tahunan: kelompok grup, sorotan, dan includeInv', () => {
  const r = laporanTahunan({ txs, trades, categories, grupGroups: groups, grupMap: map, year: 2026, now: new Date(2026, 11, 20) })
  assert.equal(r.kelompok.pakaiGrup, true)
  assert.equal(r.kelompok.rows.reduce((s, x) => s + x.total, 0), r.expense)
  const ids = r.sorotan.map((x) => x.id)
  assert.ok(ids.includes('terbesar'))
  assert.ok(ids.includes('boros:2026-12-01'))
  assert.ok(r.sorotan.length <= 3)
  const inv = laporanTahunan({ txs, trades, categories, year: 2026, includeInv: true, now: new Date(2026, 11, 20) })
  assert.equal(inv.expense, 7000000 + 501000)
  assert.equal(inv.income, 18000000 + 399500)
})

console.log(`\n${n} tes lolos`)
