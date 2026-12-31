/* Status "Aman dibeli sekarang?" di Daftar keinginan (`lib/finance/inginAman.js`).
   Jalankan: `npm run test:ingin-aman` */
import assert from 'node:assert/strict'
import { statusIngin } from '../src/lib/finance/inginAman.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

const cycle = { start: '2026-11-01', end: '2026-11-30', endLabel: '30 Nov' }
const item = (price) => ({ id: 'x', name: 'Sepatu', price })

/* Saldo total 1,2 jt, uang bebas 1 jt (200 rb dialokasikan), prakiraan terendah 800 rb. */
const spendingPlan = {
  free: 1000000,
  projection: { series: [{ date: '2026-11-15', typical: 800000 }], lowCycle: 800000, endCycle: 900000 },
}
const arusDepan = {
  series: [
    { date: '2026-11-15', typical: 800000 },
    { date: '2026-11-30', typical: 200000 },
    { date: '2026-12-01', typical: 2000000 },
  ],
  events: [{ kind: 'masuk', date: '2026-12-01', amount: 5000000, label: 'Gaji' }],
}
const ctx = { total: 1200000, spendingPlan, arusDepan, cycle }

check('beli sekarang tetap cukup -> aman', () => {
  const st = statusIngin(item(500000), ctx)
  assert.equal(st.status, 'aman')
  assert.equal(st.label, 'Aman dibeli sekarang')
  assert.equal(st.tone, 'ok')
  assert.equal(st.low, 300000)
  assert.match(st.note, /30 Nov/)
})

check('minus sebelum gajian tetapi cukup sesudah pemasukan -> tunggu gajian', () => {
  const st = statusIngin(item(900000), ctx)
  assert.equal(st.status, 'tunggu-gajian')
  assert.equal(st.label, 'Tunggu gajian')
  assert.equal(st.tone, 'warn')
  assert.equal(st.payday, '2026-12-01')
  assert.match(st.note, /1 Des/)
})

check('tetap minus walau setelah gajian -> geser bulan depan', () => {
  const st = statusIngin(item(2000000), ctx)
  assert.equal(st.status, 'geser-bulan-depan')
  assert.equal(st.label, 'Geser bulan depan')
  assert.equal(st.tone, 'bad')
  assert.match(st.note, /gajian berikutnya/)
})

check('tanpa pemasukan terjadwal -> geser bulan depan', () => {
  const st = statusIngin(item(900000), { ...ctx, arusDepan: { series: arusDepan.series, events: [] } })
  assert.equal(st.status, 'geser-bulan-depan')
  assert.match(st.note, /pemasukan terjadwal/)
})

check('tanpa spendingPlan memakai cashflow', () => {
  const cashflow = { series: [{ date: '2026-11-15', typical: 500000 }], lowCycle: 500000, endCycle: 600000 }
  const c = { total: 600000, cashflow, arusDepan, cycle }
  assert.equal(statusIngin(item(400000), c).status, 'aman')
  assert.equal(statusIngin(item(600000), c).status, 'tunggu-gajian')
})

check('tanpa prakiraan memakai saldo saja', () => {
  assert.equal(statusIngin(item(300000), { total: 500000, cycle }).status, 'aman')
  assert.equal(statusIngin(item(800000), { total: 500000, cycle }).status, 'geser-bulan-depan')
})

check('harga tidak sah -> null', () => {
  assert.equal(statusIngin({ id: 'x', name: 'X', price: 0 }, ctx), null)
  assert.equal(statusIngin(null, ctx), null)
})

console.log(`\n${n} pemeriksaan status keinginan lulus`)
