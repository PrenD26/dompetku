/* Uji pemilihan lapisan untuk tombol Escape tanpa DOM.

   `topIndex` adalah satu-satunya bagian `lib/escape.js` yang berisi keputusan;
   sisanya hanya pemasangan listener. Yang diuji di sini: prioritas menang lebih
   dulu, lalu urutan pendaftaran untuk prioritas yang sama (lapisan yang dibuka
   belakangan menutup lebih dulu). */

import assert from 'node:assert/strict'
import { topIndex } from '../src/lib/util/escape.js'

let n = 0
const check = (name, fn) => { fn(); n += 1; console.log('ok', name) }

check('tanpa lapisan tidak ada yang menang', () => {
  assert.equal(topIndex([]), -1)
})

check('satu lapisan menang dirinya sendiri', () => {
  assert.equal(topIndex([{ priority: 0, seq: 1 }]), 0)
})

check('prioritas lebih tinggi menang walau didaftarkan lebih dulu', () => {
  const entries = [
    { priority: 30, seq: 1 },
    { priority: 0, seq: 2 },
    { priority: 10, seq: 3 },
  ]
  assert.equal(topIndex(entries), 0)
})

check('prioritas sama: yang terdaftar terakhir menang', () => {
  const entries = [
    { priority: 0, seq: 1 },
    { priority: 0, seq: 7 },
    { priority: 0, seq: 3 },
  ]
  assert.equal(topIndex(entries), 1)
})

check('prioritas negatif tetap kalah dari nol', () => {
  const entries = [
    { priority: -5, seq: 9 },
    { priority: 0, seq: 1 },
  ]
  assert.equal(topIndex(entries), 1)
})

check('urutan panel di aplikasi: ConfirmHost > PhotoViewer > Sheet > Modal', () => {
  const entries = [
    { priority: 0, seq: 1 }, // Modal
    { priority: 20, seq: 2 }, // PhotoViewer
    { priority: 10, seq: 3 }, // Sheet
    { priority: 30, seq: 4 }, // ConfirmHost
  ]
  assert.equal(topIndex(entries), 3)
  assert.equal(topIndex(entries.filter((e) => e.priority !== 30)), 1)
  assert.equal(topIndex(entries.filter((e) => e.priority < 20)), 1)
  assert.equal(topIndex(entries.filter((e) => e.priority < 10)), 0)
})

console.log(`\n${n} pemeriksaan escape lulus`)
