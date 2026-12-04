/* Isi pil asisten suara. Jalankan: `node tests/test-voice-pill.mjs` */
import assert from 'node:assert/strict'
import { pillState } from '../src/lib/view/voicePill.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

eq(pillState({ phase: 'wait', text: 'sisa' }), { label: 'Tanya Avara…', heard: '', glow: false }, 'menunggu mikrofon: tanpa cahaya dan tanpa teks')
eq(pillState({ phase: 'listen', text: '  catat kopi dua puluh ribu ' }), { label: 'Mendengarkan…', heard: 'catat kopi dua puluh ribu', glow: true }, 'mendengarkan: menyala, teks dirapikan')
eq(pillState({ phase: 'listen' }).heard, '', 'tanpa teks = kosong')
eq(pillState().glow, false, 'tanpa argumen aman')

console.log(`voice-pill: ${n} ok`)
