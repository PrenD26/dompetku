/* Investasi fase 7: dividen ikut hasil tanpa mengubah jumlah, bunga deposito berjalan dan pajak bunga.
   Jalankan: `node tests/test-investasi-dividen.mjs` */
import assert from 'node:assert/strict'
import { summarize, buildHoldings, incomeLabel } from '../src/lib/finance/investasi.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }
const t = (id, kind, o = {}) => ({ id, investment_id: 'i', kind, quantity: 0, amount: 0, fee: 0, occurred_on: '2026-01-10', created_at: id, ...o })

/* dividen: jumlah dan modal tetap, hasil terealisasi naik, bukan penjualan */
const s = summarize([t('1', 'beli', { quantity: 100, amount: 1000000 }), t('2', 'dividen', { amount: 50000, fee: 5000 })])
eq([s.qty, s.cost, s.income, s.realized, s.sales.length], [100, 1000000, 45000, 45000, 0], 'dividen')
eq(incomeLabel('saham'), 'Dividen', 'label saham'); eq(incomeLabel('deposito'), 'Bunga', 'label deposito')

/* deposito yang sudah jatuh tempo: bunga bersih setelah pajak, bunga yang sudah cair tidak dihitung dua kali */
const dep = (extra, trades) => buildHoldings(
  [{ id: 'i', type: 'deposito', rate_pa: 12, tenor_months: 12, ...extra }],
  [t('1', 'beli', { quantity: 1, amount: 10000000, occurred_on: '2020-01-01' }), ...trades],
)[0]
const gross = dep({}, [])
eq(gross.value, 10000000 + gross.dep.total, 'tanpa pajak = perilaku lama')
const taxed = dep({ interest_tax: 20 }, [])
eq(taxed.value, 10000000 + Math.round(gross.dep.total * 0.8), 'pajak 20%')
eq(dep({}, [t('2', 'dividen', { amount: 300000 })]).value, 10000000 + gross.dep.total - 300000, 'bunga cair tidak ganda')

/* deposito berjalan: tanpa pilihan, nilai = modal; dengan pilihan, bunga terkumpul ikut */
const run = (extra) => buildHoldings([{ id: 'i', type: 'deposito', rate_pa: 12, tenor_months: 12, ...extra }],
  [t('1', 'beli', { quantity: 1, amount: 10000000, occurred_on: new Date(Date.now() - 100 * 86400000).toLocaleDateString('en-CA') })])[0]
eq(run({}).value, 10000000, 'belum jatuh tempo: nilai = modal')
assert.ok(run({ accrue_interest: true }).value > 10000000); n += 1

console.log(`OK: ${n} pemeriksaan`)
