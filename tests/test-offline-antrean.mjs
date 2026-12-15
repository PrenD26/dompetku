/* Antrean ubah/hapus transaksi (fase 6): tampilan saldo dan daftar ikut catatan yang menunggu.
   Jalankan: `node tests/test-offline-antrean.mjs` */
import assert from 'node:assert/strict'
import { project } from '../src/lib/data/project.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

const tx = (id, o = {}) => ({ id, kind: 'pengeluaran', account_id: 'A', to_account_id: null, amount: 100, note: id, occurred_on: '2026-12-01', ...o })
const base = {
  accounts: [{ id: 'A', balance: 1000 }, { id: 'B', balance: 500 }],
  txs: [tx('t1'), tx('t2', { kind: 'transfer', to_account_id: 'B', amount: 200 }), tx('fee', { amount: 5, fee_of: 't2' })],
  trades: [], investments: [],
}
const item = (type, payload, status = 'pending') => ({ id: `q-${type}-${Math.random()}`, type, payload, status, createdAt: 0 })
const bal = (v) => Object.fromEntries(v.accounts.map((a) => [a.id, a.balance]))

/* ubah: nominal 100 -> 300 mengurangi saldo 200 lagi, barisnya ditandai menunggu */
let v = project(base, [item('tx_edit', { txId: 't1', old: tx('t1'), changes: { amount: 300 } })])
eq(bal(v), { A: 800, B: 500 }, 'ubah nominal')
eq(v.txs.find((t) => t.id === 't1').amount, 300, 'daftar memakai nilai baru')
eq(v.txs.find((t) => t.id === 't1').pending, true, 'baris ditandai menunggu')

/* ubah pindah wallet */
v = project(base, [item('tx_edit', { txId: 't1', old: tx('t1'), changes: { account_id: 'B' } })])
eq(bal(v), { A: 1100, B: 400 }, 'ubah wallet')

/* hapus pengeluaran mengembalikan saldo dan membuang baris */
v = project(base, [item('tx_delete', { txId: 't1', old: tx('t1') })])
eq(bal(v), { A: 1100, B: 500 }, 'hapus pengeluaran')
eq(v.txs.some((t) => t.id === 't1'), false, 'baris hilang dari daftar')

/* hapus transfer ikut membuang biaya adminnya (cascade di server) */
v = project(base, [item('tx_delete', { txId: 't2', old: tx('t2', { kind: 'transfer', to_account_id: 'B', amount: 200 }) })])
eq(bal(v), { A: 1205, B: 300 }, 'hapus transfer + biaya admin')
eq(v.txs.map((t) => t.id), ['t1'], 'biaya admin ikut hilang')

/* catatan yang ditolak tidak memengaruhi tampilan */
v = project(base, [item('tx_delete', { txId: 't1', old: tx('t1') }, 'failed')])
eq(bal(v), { A: 1000, B: 500 }, 'catatan ditolak diabaikan')
eq(v.txs.length, 3, 'daftar utuh')

/* tanpa perubahan: daftar sama persis */
eq(project(base, []).txs, base.txs, 'antrean kosong')

console.log(`OK: ${n} pemeriksaan`)
