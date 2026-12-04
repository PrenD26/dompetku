/* Isi pil asisten suara. Jalankan: `node tests/test-voice-pill.mjs` */
import assert from 'node:assert/strict'
import { pillState } from '../src/lib/view/voicePill.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

eq(pillState({ text: '  catat kopi dua puluh ribu ' }), { label: 'catat kopi dua puluh ribu', heard: 'catat kopi dua puluh ribu' }, 'sudah bicara: tulisan diganti kalimat, dirapikan')
eq(pillState({}), { label: 'Mendengarkan…', heard: '' }, 'belum bicara: Mendengarkan')
eq(pillState({ text: '   ' }).label, 'Mendengarkan…', 'teks kosong dianggap belum bicara')
eq(pillState().label, 'Mendengarkan…', 'tanpa argumen aman; tidak pernah "Tanya Avara"')

console.log(`voice-pill: ${n} ok`)
