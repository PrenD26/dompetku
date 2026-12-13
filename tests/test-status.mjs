import assert from 'node:assert/strict'
import { buildStatus } from '../src/lib/finance/insights.js'
import { askSaran, checkSaran, numbersOk, saranFacts } from '../src/lib/finance/statusAi.js'
import { cycleFor } from '../src/lib/finance/budget.js'

const at = (day) => new Date(`${day}T12:00:00`)
const nov = cycleFor(1, at('2026-11-15'))
const categories = [{ id: 'makan', name: 'Makan' }, { id: 'transport', name: 'Transport' }]
const tx = (kind, day, amount, extra = {}) => ({
  kind, occurred_on: day, amount, category_id: 'makan', note: '', ...extra,
})

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

check('tanpa data tidak memvonis', () => {
  assert.equal(buildStatus({ cycle: nov }, at('2026-11-15')), null)
  assert.equal(buildStatus({
    txs: [tx('pengeluaran', '2026-11-03', 100000)], cycle: nov, categories,
  }, at('2026-11-15')), null)
})

check('pemasukan tanpa pengeluaran tidak dibilang 0%', () => {
  const s = buildStatus({
    txs: [tx('pemasukan', '2026-11-02', 1000000)], cycle: nov, categories,
  }, at('2026-11-15'))
  assert.equal(s.tone, 'sehat')
  assert.match(s.body, /Belum ada pengeluaran/)
})

check('pengeluaran melebihi pemasukan = boros', () => {
  const txs = [tx('pemasukan', '2026-11-02', 1000000), tx('pengeluaran', '2026-11-03', 1200000)]
  const s = buildStatus({ txs, cycle: nov, categories }, at('2026-11-15'))
  assert.equal(s.tone, 'boros')
  assert.match(s.body, /1\.200\.000/)
  assert.match(s.body, /1\.000\.000/)
  assert.equal(s.facts.pengeluaran, 1200000)
  assert.equal(s.facts.pemasukan, 1000000)
})

check('75% pemasukan = waspada, 50% = sehat', () => {
  const waspada = buildStatus({
    txs: [tx('pemasukan', '2026-11-02', 1000000), tx('pengeluaran', '2026-11-03', 760000)],
    cycle: nov, categories,
  }, at('2026-11-15'))
  const sehat = buildStatus({
    txs: [
      tx('pemasukan', '2026-11-02', 1000000),
      tx('pengeluaran', '2026-11-03', 250000),
      tx('pengeluaran', '2026-11-04', 250000, { category_id: 'transport' }),
    ],
    cycle: nov, categories,
  }, at('2026-11-15'))
  assert.equal(waspada.tone, 'waspada')
  assert.equal(sehat.tone, 'sehat')
})

check('laju anggaran jauh di depan umur siklus = boros', () => {
  const txs = [tx('pengeluaran', '2026-11-02', 800000)]
  const s = buildStatus({
    txs, cycle: nov, categories, budgets: [{ category_id: 'makan', amount: 1000000 }],
    spent: { makan: 800000 },
  }, at('2026-11-15'))
  assert.equal(s.tone, 'boros')
  assert.equal(s.facts.anggaranPersen, 80)
})

check('kategori dominan muncul di detail dan fakta', () => {
  const txs = [
    tx('pemasukan', '2026-11-02', 1000000),
    tx('pengeluaran', '2026-11-03', 450000),
    tx('pengeluaran', '2026-11-04', 50000, { category_id: 'transport' }),
  ]
  const s = buildStatus({ txs, cycle: nov, categories }, at('2026-11-15'))
  assert.equal(s.facts.kategoriUtama, 'Makan')
  assert.equal(s.facts.kategoriPersen, 90)
  assert.match(s.body, /Makan menyerap 90%/)
  assert.match(s.detail, /hari lagi/)
})

check('fakta yang dikirim hanya angka yang sudah dihitung', () => {
  const txs = [tx('pemasukan', '2026-11-02', 1000000), tx('pengeluaran', '2026-11-03', 1200000)]
  const s = buildStatus({ txs, cycle: nov, categories }, at('2026-11-15'))
  const lines = saranFacts(s)
  assert.ok(lines.some((l) => l.includes('1.200.000')))
  assert.ok(lines.some((l) => l.includes('hari tersisa')))
})

check('narasi dengan angka dari fakta diterima, angka karangan ditolak', () => {
  const txs = [tx('pemasukan', '2026-11-02', 1000000), tx('pengeluaran', '2026-11-03', 1200000)]
  const s = buildStatus({ txs, cycle: nov, categories }, at('2026-11-15'))

  const ok = checkSaran({
    narasi: 'Bulan ini kamu boros: pengeluaran Rp 1.200.000 lebih besar dari pemasukan Rp 1.000.000. Tahan belanja dulu sampai gajian.',
  }, s)
  assert.match(ok, /boros/)

  assert.equal(checkSaran({
    narasi: 'Bulan ini kamu boros: pengeluaran Rp 9.999.000 lebih besar dari pemasukan Rp 1.000.000.',
  }, s), null)

  assert.equal(checkSaran({ narasi: 'Pengeluaran 1,2 juta lebih besar dari pemasukan 1 juta, jadi kamu boros.' }, s) !== null, true)
  assert.equal(numbersOk('pakai 2026', s), false)
})

check('askSaran membuang balasan rusak dan meneruskan yang sah', async () => {
  const txs = [tx('pemasukan', '2026-11-02', 1000000), tx('pengeluaran', '2026-11-03', 1200000)]
  const s = buildStatus({ txs, cycle: nov, categories }, at('2026-11-15'))
  const good = await askSaran(s, async () => ({
    narasi: 'Kamu sedang boros: pengeluaran Rp 1.200.000 melebihi pemasukan Rp 1.000.000. Delapan hari lagi gajian, jadi kecilkan belanja.',
  }))
  assert.match(good, /boros/)
  const bad = await askSaran(s, async () => ({
    narasi: 'Kamu sedang boros: pengeluaran Rp 7.777.000 melebihi pemasukan Rp 1.000.000.',
  }))
  assert.equal(bad, null)
})

check('tampilan ringkas: lencana, satu kalimat pendek, dua chip, langkah', () => {
  const ok = buildStatus({ txs: [tx('pemasukan', '2026-11-02', 8000000), tx('pengeluaran', '2026-11-03', 250000)], cycle: nov, categories }, at('2026-11-15'))
  assert.equal(ok.badge, 'Sehat')
  assert.match(ok.headline, /^Aman\. Sisa Rp\s7,75\s?jt sampai gajian\.$/)
  assert.ok(ok.headline.split(' ').length <= 9 && ok.chips.length === 2 && ok.act.length > 0)
  const bad = buildStatus({ txs: [tx('pemasukan', '2026-11-02', 1000000), tx('pengeluaran', '2026-11-03', 1200000)], cycle: nov, categories }, at('2026-11-15'))
  assert.deepEqual([bad.badge, bad.headline], ['Boros', 'Pengeluaran melebihi pemasukan.'])
  const masked = buildStatus({ txs: [tx('pemasukan', '2026-11-02', 8000000)], cycle: nov, categories }, at('2026-11-15'), { short: () => 'Rp ***' })
  assert.match(masked.headline, /Rp \*\*\*/)
})

console.log(`\n${n} lulus`)
