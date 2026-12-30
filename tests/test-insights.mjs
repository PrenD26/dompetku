import assert from 'node:assert/strict'
import { buildInsights } from '../src/lib/finance/insights.js'
import { cycleFor } from '../src/lib/finance/budget.js'

const at = (day) => new Date(`${day}T12:00:00`)
const nov = cycleFor(1, at('2026-11-15'))
const ids = (list) => list.map((i) => i.id)
const has = (list, prefix) => ids(list).some((id) => id.startsWith(prefix))

const categories = [
  { id: 'makan', name: 'Makan' },
  { id: 'transport', name: 'Transportasi' },
]
const tx = (day, amount, extra = {}) => ({
  kind: 'pengeluaran', occurred_on: day, amount, category_id: 'makan', note: 'Warung', ...extra,
})

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

check('tanpa data tidak mengarang saran', () => {
  assert.deepEqual(buildInsights({ cycle: nov }, at('2026-11-15')), [])
})

check('anggaran 80% muncul, 79% tidak', () => {
  const base = { cycle: nov, categories, budgets: [{ category_id: 'makan', amount: 100000 }] }
  assert.ok(has(buildInsights({ ...base, spent: { makan: 80000 } }, at('2026-11-15')), 'anggaran-hampir:makan'))
  assert.ok(!has(buildInsights({ ...base, spent: { makan: 79000 } }, at('2026-11-15')), 'anggaran-hampir'))
})

check('anggaran lewat tidak dianggap "hampir habis"', () => {
  const out = buildInsights({
    cycle: nov, categories, budgets: [{ category_id: 'makan', amount: 100000 }],
    spent: { makan: 120000 },
  }, at('2026-11-15'))
  assert.ok(!has(out, 'anggaran-hampir'))
})

check('laju belanja butuh minimal 3 hari berjalan', () => {
  const budgets = [{ category_id: 'makan', amount: 1000000 }]
  const early = cycleFor(1, at('2026-11-02'))
  assert.ok(!has(buildInsights({ cycle: early, categories, budgets, spent: { makan: 400000 } }, at('2026-11-02')), 'laju-belanja'))
  /* 15 Nov = 50% siklus; 70% anggaran terpakai berarti 20 poin di depan. */
  assert.ok(has(buildInsights({ cycle: nov, categories, budgets, spent: { makan: 700000 } }, at('2026-11-15')), 'laju-belanja'))
})

check('kategori melonjak butuh dua siklus pembanding', () => {
  const txs = [
    tx('2026-09-10', 100000), tx('2026-10-10', 100000), tx('2026-11-10', 200000),
  ]
  const out = buildInsights({ cycle: nov, categories, txs, spent: { makan: 200000 } }, at('2026-11-15'))
  assert.ok(has(out, 'kategori-melonjak:makan'))

  const oneCycle = buildInsights({
    cycle: nov, categories, txs: [tx('2026-10-10', 100000), tx('2026-11-10', 200000)],
    spent: { makan: 200000 },
  }, at('2026-11-15'))
  assert.ok(!has(oneCycle, 'kategori-melonjak'))
})

check('kenaikan kecil di bawah Rp100rb tidak dilaporkan', () => {
  const out = buildInsights({
    cycle: nov, categories,
    txs: [tx('2026-09-10', 20000), tx('2026-10-10', 20000), tx('2026-11-10', 90000)],
    spent: { makan: 90000 },
  }, at('2026-11-15'))
  assert.ok(!has(out, 'kategori-melonjak'))
})

check('tagihan lewat tempo lebih mendesak dari yang mendatang', () => {
  const soon = buildInsights({
    cycle: nov, categories,
    recurring: [{ id: 'r1', kind: 'pengeluaran', note: 'Sewa', amount: 900000, next_due: '2026-11-16' }],
  }, at('2026-11-15'))
  assert.equal(soon[0].id, 'tagihan-dekat:r1')
  assert.equal(soon[0].tone, 'warn')

  const late = buildInsights({
    cycle: nov, categories,
    recurring: [{ id: 'r2', kind: 'pengeluaran', note: 'Sewa', amount: 900000, next_due: '2026-11-13' }],
  }, at('2026-11-15'))
  assert.equal(late[0].tone, 'urgent')
  assert.match(late[0].body, /Terlewat 2 hari/)
})

check('disembunyikan hilang sepanjang siklus ini, muncul lagi siklus berikutnya', () => {
  const rec = [{ id: 'r1', kind: 'pengeluaran', note: 'Sewa', amount: 900000, next_due: '2026-11-16' }]
  const hidden = { 'tagihan-dekat:r1': nov.start }
  assert.ok(!has(buildInsights({ cycle: nov, categories, recurring: rec }, at('2026-11-15'), { hidden }), 'tagihan-dekat'))

  const dec = { ...nov, start: '2026-12-01' }
  assert.ok(has(buildInsights({ cycle: dec, categories, recurring: rec }, at('2026-11-15'), { hidden }), 'tagihan-dekat'))
})

check('anggaran lewat jadi saran paling mendesak', () => {
  const out = buildInsights({
    cycle: nov, categories,
    budgets: [{ category_id: 'makan', amount: 100000 }],
    spent: { makan: 150000 },
    safe: { over: true, left: -50000, days: 15, until: '30 Nov' },
  }, at('2026-11-15'))
  assert.equal(out[0].id, 'aman-minus')
})

check('merchant tanpa kategori muncul setelah 3 kali', () => {
  const txs = [
    tx('2026-11-01', 25000, { category_id: null, note: 'Kopi Kenangan' }),
    tx('2026-11-05', 25000, { category_id: null, note: 'Kopi Kenangan' }),
    tx('2026-11-09', 25000, { category_id: null, note: 'Kopi Kenangan' }),
  ]
  const out = buildInsights({ cycle: nov, categories, txs }, at('2026-11-15'))
  const found = out.find((i) => i.id.startsWith('tanpa-kategori:'))
  assert.ok(found)
  assert.equal(found.action.kind, 'search')
})

check('tujuan tanpa setoran 21 hari muncul', () => {
  const out = buildInsights({
    cycle: nov, categories,
    goals: [{ id: 'g1', name: 'Liburan', target_amount: 5000000, account_id: 'w1' }],
    balances: { w1: 500000 },
    txs: [{ kind: 'transfer', occurred_on: '2026-10-20', amount: 100000, to_account_id: 'w1' }],
  }, at('2026-11-15'))
  const found = out.find((i) => i.id === 'tujuan-tertinggal:g1')
  assert.ok(found)
  assert.equal(found.action.kind, 'allocate')
})

check('tujuan alokasi dibaca dari tanggal setoran terakhir', () => {
  const goal = (lastDeposit) => ({
    id: 'g2', name: 'Laptop', target_amount: 8000000, account_id: null, saved: 1000000, lastDeposit,
  })
  const run = (g) => buildInsights({ cycle: nov, categories, goals: [g], balances: { w1: 9000000 } }, at('2026-11-15'))
  assert.ok(has(run(goal('2026-10-20')), 'tujuan-tertinggal:g2'))
  assert.ok(!has(run(goal('2026-11-10')), 'tujuan-tertinggal'))
  assert.ok(has(run(goal(null)), 'tujuan-tertinggal:g2'))
})

check('tujuan alokasi yang sudah tercapai tidak ditagih', () => {
  const out = buildInsights({
    cycle: nov, categories,
    goals: [{ id: 'g3', name: 'Motor', target_amount: 1000000, account_id: null, saved: 1000000, lastDeposit: '2026-01-01' }],
  }, at('2026-11-15'))
  assert.ok(!has(out, 'tujuan-tertinggal'))
})

check('dana darurat memakai median tiga siklus', () => {
  const txs = [
    tx('2026-08-10', 1000000), tx('2026-09-10', 1000000), tx('2026-10-10', 1000000),
  ]
  const out = buildInsights({ cycle: nov, categories, txs, balances: { w1: 1000000 } }, at('2026-11-15'))
  assert.ok(has(out, 'dana-darurat'))
})

check('dana darurat tidak muncul kalau sudah ada tujuannya', () => {
  const txs = [
    tx('2026-08-10', 1000000), tx('2026-09-10', 1000000), tx('2026-10-10', 1000000),
  ]
  const out = buildInsights({
    cycle: nov, categories, txs, balances: { w1: 1000000 },
    goals: [{ id: 'g1', name: 'Dana darurat', target_amount: 3000000, account_id: 'w1' }],
  }, at('2026-11-15'))
  assert.ok(!has(out, 'dana-darurat'))
})

check('urutan mengikuti prioritas', () => {
  const out = buildInsights({
    cycle: nov, categories,
    budgets: [{ category_id: 'makan', amount: 100000 }],
    spent: { makan: 85000 },
    safe: { over: true, left: -1, days: 3, until: '30 Nov' },
    recurring: [{ id: 'r1', kind: 'pengeluaran', note: 'Sewa', amount: 900000, next_due: '2026-11-15' }],
  }, at('2026-11-15'))
  assert.deepEqual(out.map((i) => i.priority).sort((a, b) => b - a), out.map((i) => i.priority))
})

check('tagihan paylater dalam 3 hari jadi saran, lebih jauh tidak', () => {
  const near = [{ id: 'spl', name: 'SPayLater', date: '2026-11-17', amount: 300000 }]
  const list = buildInsights({ cycle: nov, categories, paylaterDue: near }, at('2026-11-15'))
  assert.ok(has(list, 'paylater-tempo:spl'))
  const item = list.find((i) => i.id === 'paylater-tempo:spl')
  assert.equal(item.tone, 'warn')
  assert.match(item.body, /^2 hari lagi/)
  const far = [{ id: 'spl', name: 'SPayLater', date: '2026-11-25', amount: 300000 }]
  assert.ok(!has(buildInsights({ cycle: nov, categories, paylaterDue: far }, at('2026-11-15')), 'paylater-tempo'))
})

check('tagihan paylater hari ini mendesak dan bisa disembunyikan sampai siklus berikutnya', () => {
  const due = [{ id: 'spl', name: 'SPayLater', date: '2026-11-15', amount: 300000 }]
  const list = buildInsights({ cycle: nov, categories, paylaterDue: due }, at('2026-11-15'))
  const item = list.find((i) => i.id === 'paylater-tempo:spl')
  assert.equal(item.tone, 'urgent')
  assert.match(item.body, /^Jatuh tempo hari ini/)
  const hidden = { 'paylater-tempo:spl': nov.start }
  assert.ok(!has(buildInsights({ cycle: nov, categories, paylaterDue: due }, at('2026-11-15'), { hidden }), 'paylater-tempo'))
})

check('tagihan paylater nol atau tanpa tanggal tidak jadi saran', () => {
  const bad = [{ id: 'a', name: 'A', date: '2026-11-16', amount: 0 }, { id: 'b', name: 'B', amount: 1000 }]
  assert.ok(!has(buildInsights({ cycle: nov, categories, paylaterDue: bad }, at('2026-11-15')), 'paylater-tempo'))
})

const salaryTxs = ['2026-08-25', '2026-09-25', '2026-10-26', '2026-11-12'].map((d) => ({
  kind: 'pemasukan', occurred_on: d, amount: 5000000, note: 'Gaji PT Maju', category_id: 'gaji', account_id: 'bca',
}))

check('gaji yang berulang di riwayat ditawarkan jadi jadwal, lengkap dengan isian', () => {
  const txs = salaryTxs.map((t) => (t.occurred_on === '2026-11-12' ? { ...t, occurred_on: '2026-11-25' } : t))
  const list = buildInsights({ cycle: nov, categories, txs }, at('2026-11-26'))
  const item = list.find((i) => i.id.startsWith('jadwal-gaji:'))
  assert.ok(item)
  assert.equal(item.action.kind, 'jadwal')
  assert.equal(item.action.draft.freq, 'bulanan')
  assert.equal(item.action.draft.amount, 5000000)
  assert.equal(item.action.draft.next_due, '2026-12-25')
  assert.match(item.body, /tiap tgl 25$/)
})

check('tawaran gaji hilang bila sudah ada jadwal pemasukan, atau disembunyikan', () => {
  const txs = salaryTxs.map((t) => (t.occurred_on === '2026-11-12' ? { ...t, occurred_on: '2026-11-25' } : t))
  const recurring = [{ id: 'g', kind: 'pemasukan', amount: 5000000, day_of_month: 25, next_due: '2026-12-25', active: true }]
  assert.ok(!has(buildInsights({ cycle: nov, categories, txs, recurring }, at('2026-11-26')), 'jadwal-gaji'))
  const first = buildInsights({ cycle: nov, categories, txs }, at('2026-11-26')).find((i) => i.id.startsWith('jadwal-gaji:'))
  const hidden = { [first.id]: nov.start }
  assert.ok(!has(buildInsights({ cycle: nov, categories, txs }, at('2026-11-26'), { hidden }), 'jadwal-gaji'))
})

check('tagihan berulang di riwayat ditawarkan jadi jadwal pengeluaran', () => {
  const txs = ['2026-08-20', '2026-09-20', '2026-10-20', '2026-11-20'].map((d) => ({
    kind: 'pengeluaran', occurred_on: d, amount: 54000, note: 'Netflix', category_id: 'hiburan',
  }))
  const list = buildInsights({ cycle: nov, categories, txs }, at('2026-11-25'))
  const item = list.find((i) => i.id === 'jadwal-tagihan:netflix')
  assert.ok(item)
  assert.equal(item.action.kind, 'jadwal')
  assert.equal(item.action.draft.kind, 'pengeluaran')
  assert.equal(item.action.draft.next_due, '2026-12-20')
  const rec = [{ id: 'r', kind: 'pengeluaran', note: 'Netflix', amount: 54000, day_of_month: 20, next_due: '2026-12-20', active: true }]
  assert.ok(!has(buildInsights({ cycle: nov, categories, txs, recurring: rec }, at('2026-11-25')), 'jadwal-tagihan'))
})

check('langganan yang naik harga muncul sebagai saran', () => {
  const txs = ['2026-09-20', '2026-10-20'].map((d) => ({
    kind: 'pengeluaran', occurred_on: d, amount: 54000, note: 'Netflix', category_id: 'makan',
  }))
  txs.push({ kind: 'pengeluaran', occurred_on: '2026-11-20', amount: 62000, note: 'Netflix', category_id: 'makan' })
  const rec = [{ id: 'r1', kind: 'pengeluaran', note: 'Netflix', amount: 54000, day_of_month: 20, next_due: '2026-12-20', active: true }]
  const item = buildInsights({ cycle: nov, categories, txs, recurring: rec }, at('2026-11-25'))
    .find((i) => i.id === 'langganan-naik:r1')
  assert.ok(item)
  assert.equal(item.action.kind, 'panel')
  assert.equal(item.action.panel, 'berulang')
  assert.match(item.body, /54\.000.*62\.000.*15%/)
})

check('dua jadwal mirip hanya bila frekuensinya sama', () => {
  const a = { id: 'a', kind: 'pengeluaran', note: 'Netflix', amount: 54000, day_of_month: 5 }
  const b = { id: 'b', kind: 'pengeluaran', note: 'Netflix', amount: 54000, day_of_month: 5 }
  assert.ok(has(buildInsights({ cycle: nov, categories, recurring: [a, b] }, at('2026-11-15')), 'langganan-mirip'))
  const weekly = { ...b, freq: 'mingguan' }
  assert.ok(!has(buildInsights({ cycle: nov, categories, recurring: [a, weekly] }, at('2026-11-15')), 'langganan-mirip'))
})

console.log(`\n${n} pemeriksaan saran lulus`)
