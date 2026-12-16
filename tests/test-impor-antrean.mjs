/* Antrean impor beberapa berkas. Jalankan: `node tests/test-impor-antrean.mjs` */
import assert from 'node:assert/strict'
import {
  emptyBatch, startBatch, isMulti, remaining, current, upcoming, record, advance, lastOk, summary,
} from '../src/lib/impor/antrean.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

eq(isMulti(emptyBatch()), false, 'kosong bukan antrean')
eq(isMulti(startBatch(['a'])), false, 'satu berkas = alur lama, tanpa tampilan antrean')
eq(isMulti(startBatch(['a', 'b'])), true)
eq(startBatch(['a', null, undefined, 'b']).files, ['a', 'b'], 'berkas kosong dibuang')
eq(startBatch(null).files, [], 'null aman')

let b = startBatch(['a', 'b', 'c'])
eq([current(b), upcoming(b), remaining(b)], ['a', 'b', 2])
b = record(b, { name: 'a', status: 'ok', count: 10, wallet: 'BCA' })
b = advance(b)
eq([current(b), upcoming(b), remaining(b)], ['b', 'c', 1])
b = record(b, { name: 'b', status: 'lewati' })
b = advance(b)
eq([current(b), upcoming(b), remaining(b)], ['c', null, 0], 'berkas terakhir tidak punya berikutnya')
eq(advance(b).i, 2, 'advance berhenti di ujung')
b = record(b, { name: 'c', status: 'gagal', reason: 'Bukan statement' })
eq(b.log.map((l) => [l.index, l.status]), [[0, 'ok'], [1, 'lewati'], [2, 'gagal']])

/* satu berkas hanya satu catatan: hasil terakhir menimpa */
let r = startBatch(['a', 'b'])
r = record(r, { name: 'a', status: 'lewati' })
r = record(r, { name: 'a', status: 'ok', count: 3 })
eq(r.log.length, 1, 'tidak ganda')
eq(r.log[0].status, 'ok')

eq(lastOk(b.log).name, 'a', 'berkas sukses terakhir')
eq(lastOk([{ status: 'gagal' }]), null)
eq(lastOk(undefined), null)

eq(summary(b.log), { berkas: 1, transaksi: 10, lewati: 1, gagal: 1 })
eq(summary([{ status: 'ok', count: 5 }, { status: 'ok', count: '7' }]), { berkas: 2, transaksi: 12, lewati: 0, gagal: 0 }, 'jumlah transaksi dijumlahkan')
eq(summary(undefined), { berkas: 0, transaksi: 0, lewati: 0, gagal: 0 })
eq(remaining(undefined), 0); eq(current(undefined), null)

console.log(`OK — ${n} pemeriksaan`)
