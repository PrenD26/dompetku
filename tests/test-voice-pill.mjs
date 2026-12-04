/* Isi pil asisten suara. Jalankan: `node tests/test-voice-pill.mjs` */
import assert from 'node:assert/strict'
import { pillState } from '../src/lib/view/voicePill.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

eq(pillState({ phase: 'wait', text: 'sisa' }), { label: 'Tanya Avara…', heard: '', glow: false }, 'menunggu mikrofon: tanpa cahaya dan tanpa teks')
eq(pillState({ phase: 'listen', text: '  catat kopi dua puluh ribu ' }), { label: 'catat kopi dua puluh ribu', heard: 'catat kopi dua puluh ribu', glow: true }, 'sudah bicara: tulisan diganti kalimat, dirapikan')
eq(pillState({ phase: 'listen' }), { label: 'Mendengarkan…', heard: '', glow: true }, 'belum bicara: Mendengarkan')
eq(pillState({ phase: 'listen', text: '   ' }).label, 'Mendengarkan…', 'teks kosong dianggap belum bicara')
eq(pillState().glow, false, 'tanpa argumen aman')

console.log(`voice-pill: ${n} ok`)
