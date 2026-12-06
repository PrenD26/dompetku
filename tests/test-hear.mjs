/* Koreksi salah dengar ucapan: `node tests/test-hear.mjs`. */
import assert from 'node:assert/strict'
import { fixHear } from '../src/lib/view/voiceHear.js'

let n = 0
const eq = (a, b, msg) => { assert.equal(a, b, msg); n += 1 }

eq(fixHear('copy'), 'kopi', 'copy → kopi')
eq(fixHear('beli copy susu'), 'beli kopi susu', 'kata utuh di tengah kalimat')
eq(fixHear('Copy'), 'Kopi', 'huruf besar di awal dipertahankan')
eq(fixHear('coffee dan tea'), 'kopi dan teh', 'beberapa kata sekaligus')
eq(fixHear('copyright copycat'), 'copyright copycat', 'bagian kata yang lebih panjang tidak diubah')
eq(fixHear(fixHear('copy')), 'kopi', 'aman dijalankan berulang')
eq(fixHear(''), '', 'teks kosong')
eq(fixHear(null), '', 'null')

console.log(`OK — ${n} pemeriksaan`)
