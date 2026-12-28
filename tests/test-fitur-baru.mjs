import assert from 'node:assert/strict'
import { parseBelanja, simulasi, simulasiSpec } from '../src/lib/finance/simulasi.js'
import { rekap } from '../src/lib/finance/rekap.js'
import { jadwalPengingat } from '../src/lib/finance/pengingat.js'
import { askVoice } from '../src/lib/chat/voiceAsk.js'

assert.deepEqual(parseBelanja('beli sepatu 600rb'), { amount: 600000, name: 'sepatu' })
assert.equal(parseBelanja('beli 2 kaos 150 ribu').amount, 150000)
assert.equal(parseBelanja('beli sepatu'), null)
assert.equal(simulasiSpec('beli sepatu 600rb'), null, 'catatan biasa bukan pertanyaan')
assert.equal(simulasiSpec('aman gak kalau beli sepatu 600rb').amount, 600000)

const s = simulasi({ amount: 600000, total: 3000000, safe: { perDay: 150000, left: 4200000, days: 28 }, cashflow: { enough: true, endTypical: 950000, low: 950000 } })
assert.deepEqual([s.jatah.after, s.akhir.after, s.verdict], [128571, 350000, 'ketat'])
assert.equal(simulasi({ amount: 5000000, total: 3000000 }).verdict, 'kurang')

const a = askVoice('aman gak kalau beli sepatu 600rb', { simulasi: { total: 3000000 } }, new Date('2026-12-28T10:00:00'))
assert.equal(a.value, 'Aman')

const tx = (kind, amount, occurred_on, category_id = 'c') => ({ kind, amount, occurred_on, category_id })
const r = rekap({
  txs: [tx('pemasukan', 1000, '2026-11-02'), tx('pengeluaran', 300, '2026-11-05'), tx('pengeluaran', 100, '2026-10-05')],
  snapshots: [{ day: '2026-10-31', saldo: 500, investasi: 0 }, { day: '2026-11-30', saldo: 1200, investasi: 0 }],
}, new Date('2026-12-28T10:00:00'))
assert.deepEqual([r.sisa, r.pctSisa, r.naik.pct, r.boros.date, r.kekayaan.diff], [700, 70, 200, '2026-11-05', 700])

const n = jadwalPengingat({ recurring: [{ id: 1, kind: 'pengeluaran', active: true, next_due: '2026-12-31', amount: 5 }] }, new Date('2026-12-28T07:00:00'))
assert.deepEqual(n.map((x) => x.at.getDate()), [28, 31])
console.log('OK: fitur baru')
