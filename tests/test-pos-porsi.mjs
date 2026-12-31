import assert from 'node:assert/strict'
import { daftarPos, kurangiTagihan } from '../src/lib/finance/posTahunan.js'
import { hitungPorsi, saranBeli, totalPorsi } from '../src/lib/finance/porsi.js'
import { uangAman } from '../src/lib/finance/uangAman.js'
import { bersihkanAlarm, tercapai } from '../src/lib/pasar/alarm.js'

const due = new Date()
due.setDate(due.getDate() + 10)
const next = due.toLocaleDateString('en-CA')
const item = { id: 'r1', kind: 'pengeluaran', amount: 1200000, freq: 'tahunan', next_due: next, note: 'STNK' }
const goal = { id: 'g1', saved: 500000, target_date: next }
const links = { r1: 'g1' }

/* Status pos. */
assert.equal(daftarPos({ recurring: [item] })[0].status, 'belum')
assert.equal(daftarPos({ recurring: [item] })[0].perBulan, 1200000)
assert.equal(daftarPos({ recurring: [item], goals: [goal], links })[0].status, 'nabung')
assert.equal(daftarPos({ recurring: [item], goals: [{ ...goal, saved: 1200000 }], links })[0].status, 'siap')
assert.equal(daftarPos({ recurring: [item], goals: [{ ...goal, target_date: '2020-01-01' }], links })[0].status, 'lewat')
assert.equal(daftarPos({ recurring: [{ ...item, freq: 'bulanan' }] }).length, 0)

/* Dana yang sudah disisihkan tidak dikurangkan dua kali. */
const entries = [{ goal_id: 'g1', account_id: 'w1', amount: 500000 }]
const opts = { goals: [goal], goalEntries: entries, links, walletIds: new Set(['w1']) }
assert.equal(kurangiTagihan([item], opts)[0].amount, 700000)
assert.equal(kurangiTagihan([item], { ...opts, walletIds: new Set() })[0].amount, 1200000)
const input = {
  accounts: [{ id: 'w1', balance: 3000000 }], goals: [goal], goalEntries: entries, recurring: [item],
  cycle: { start: new Date().toLocaleDateString('en-CA'), end: next, daysLeft: 11 }, txs: [], budgets: [], spent: {},
}
assert.equal(uangAman({ ...input, posLinks: links }).safe - uangAman(input).safe, 500000)

/* Porsi: aset fisik tidak ikut, selisih dalam rupiah. */
const holdings = [
  { type: 'saham', qty: 1, value: 750 },
  { type: 'emas', qty: 1, value: 250 },
  { type: 'properti', qty: 1, value: 9000 },
]
const { total, rows } = hitungPorsi(holdings, { saham: 50, emas: 50 })
assert.equal(total, 1000)
assert.deepEqual(rows.map((r) => [r.k, r.status, r.diff]), [['saham', 'lebih', -250], ['emas', 'kurang', 250]])
assert.equal(totalPorsi({ saham: '60', emas: '40', crypto: '' }), 100)

/* Saran beli: hanya ke jenis yang kurang, jumlahnya tepat. */
assert.deepEqual(saranBeli(holdings, { saham: 50, emas: 50 }, 100), [{ k: 'emas', amount: 100 }])
const bagi = saranBeli(holdings, { saham: 50, emas: 30, crypto: 20 }, 1000001)
assert.equal(bagi.reduce((s, r) => s + r.amount, 0), 1000001)
assert.deepEqual(saranBeli(holdings, { saham: 50 }, 100), [])
assert.deepEqual(saranBeli(holdings, { saham: 50, emas: 50 }, ''), [])

/* Alarm harga. */
assert.equal(tercapai({ dir: 'bawah', price: 9000 }, 9000), true)
assert.equal(tercapai({ dir: 'bawah', price: 9000 }, 9100), false)
assert.equal(tercapai({ dir: 'atas', price: 9000 }, 9100), true)
assert.equal(tercapai({ dir: 'bawah', price: 9000 }, undefined), false)
assert.equal(bersihkanAlarm([{ id: 'a', kind: 'saham', code: 'BBCA', dir: 'bawah', price: 1 }, { id: 'b' }]).length, 1)

console.log('pos, porsi, saran beli, alarm: lolos')
