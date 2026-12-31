/* Peringatan pengeluaran janggal (`lib/finance/janggal.js`) dan sambungannya
   ke `buildInsights`. Jalankan: `npm run test:janggal` */
import assert from 'node:assert/strict'
import { lonjakanPengeluaran, transaksiMiripHariIni } from '../src/lib/finance/janggal.js'
import { buildInsights } from '../src/lib/finance/insights.js'
import { cycleFor } from '../src/lib/finance/budget.js'

const at = (day) => new Date(`${day}T12:00:00`)
const nov = cycleFor(1, at('2026-11-15'))
const today = '2026-11-15'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

const categories = [{ id: 'makan', name: 'Makan di luar' }]
const tx = (day, amount, extra = {}) => ({
  kind: 'pengeluaran', occurred_on: day, amount, category_id: 'makan', note: 'Warung', ...extra,
})
const biasa = [tx('2026-10-01', 40000), tx('2026-10-10', 40000), tx('2026-10-20', 40000)]

check('lonjakan 2,5× median terdeteksi', () => {
  const out = lonjakanPengeluaran([...biasa, tx('2026-11-14', 100000)], { categories, today })
  assert.ok(out)
  assert.equal(out.label, 'Makan di luar')
  assert.equal(out.amount, 100000)
  assert.equal(out.base, 40000)
  assert.equal(out.ratio, 2.5)
})

check('lonjakan kecil di bawah 2× atau selisih Rp50rb tidak dilaporkan', () => {
  assert.equal(lonjakanPengeluaran([...biasa, tx('2026-11-14', 70000)], { categories, today }), null)
  const murah = [tx('2026-10-01', 5000), tx('2026-10-10', 5000), tx('2026-10-20', 5000)]
  assert.equal(lonjakanPengeluaran([...murah, tx('2026-11-14', 12000)], { categories, today }), null)
})

check('butuh minimal tiga transaksi pembanding', () => {
  const kurang = [tx('2026-10-01', 40000), tx('2026-10-10', 40000)]
  assert.equal(lonjakanPengeluaran([...kurang, tx('2026-11-14', 100000)], { categories, today }), null)
})

check('transaksi di luar 7 hari terakhir tidak dianggap lonjakan baru', () => {
  assert.equal(lonjakanPengeluaran([...biasa, tx('2026-11-01', 100000)], { categories, today }), null)
})

check('kategori sistem dilewati', () => {
  const skip = new Set(['makan'])
  assert.equal(lonjakanPengeluaran([...biasa, tx('2026-11-14', 100000)], { categories, today, skip }), null)
})

check('dua pengeluaran mirip hari ini dikelompokkan, berbeda nominal tidak', () => {
  const a = tx(today, 25000, { occurred_time: '12:55', note: 'Kopi' })
  const b = tx(today, 25000, { occurred_time: '13:00', note: 'Kopi' })
  const groups = transaksiMiripHariIni([a, b], today, at(today).getTime())
  assert.equal(groups.length, 1)
  assert.equal(groups[0].length, 2)
  assert.deepEqual(transaksiMiripHariIni([a, { ...b, amount: 26000 }], today, at(today).getTime()), [])
  assert.deepEqual(transaksiMiripHariIni([a, { ...b, occurred_on: '2026-11-14' }], today, at(today).getTime()), [])
})

check('buildInsights: lonjakan memakai judul "2,5× biasanya"', () => {
  const txs = [...biasa, tx('2026-11-14', 100000, { id: 'spike' })]
  const out = buildInsights({ cycle: nov, categories, txs }, at(today))
  const item = out.find((i) => i.id.startsWith('janggal-lonjakan:'))
  assert.ok(item)
  assert.equal(item.tone, 'warn')
  assert.equal(item.title, 'Makan di luar 2,5× biasanya')
  assert.equal(item.action.kind, 'search')
  assert.match(item.body, /100\.000.*40\.000/)
})

check('buildInsights: dua transaksi mirip hari ini jadi peringatan mendesak', () => {
  const txs = [
    tx(today, 25000, { id: 'a', occurred_time: '12:55', note: 'Kopi Kenangan' }),
    tx(today, 25000, { id: 'b', occurred_time: '13:00', note: 'Kopi Kenangan' }),
  ]
  const out = buildInsights({ cycle: nov, categories, txs }, at(today))
  const item = out.find((i) => i.id.startsWith('janggal-mirip:'))
  assert.ok(item)
  assert.equal(item.tone, 'urgent')
  assert.equal(item.title, 'Ada 2 transaksi mirip hari ini')
  assert.equal(item.action.kind, 'search')
  const hidden = { [item.id]: nov.start }
  assert.ok(!buildInsights({ cycle: nov, categories, txs }, at(today), { hidden }).some((i) => i.id.startsWith('janggal-mirip')))
})

check('buildInsights: nominal berbeda hari ini bukan transaksi mirip', () => {
  const txs = [
    tx(today, 25000, { occurred_time: '12:55', note: 'Kopi' }),
    tx(today, 26000, { occurred_time: '13:00', note: 'Kopi' }),
  ]
  assert.ok(!buildInsights({ cycle: nov, categories, txs }, at(today)).some((i) => i.id.startsWith('janggal-mirip')))
})

console.log(`\n${n} pemeriksaan pengeluaran janggal lulus`)
