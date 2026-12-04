/* Isi pil asisten suara. Jalankan: `node tests/test-voice-pill.mjs` */
import assert from 'node:assert/strict'
import { PILL_CLOSE_MS, PILL_OPEN_MS, pillMorph, pillState } from '../src/lib/view/voicePill.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

eq(pillState({ text: '  catat kopi dua puluh ribu ' }), { label: 'catat kopi dua puluh ribu', heard: 'catat kopi dua puluh ribu' }, 'sudah bicara: tulisan diganti kalimat, dirapikan')
eq(pillState({}), { label: 'Mendengarkan…', heard: '' }, 'belum bicara: Mendengarkan')
eq(pillState({ text: '   ' }).label, 'Mendengarkan…', 'teks kosong dianggap belum bicara')
eq(pillState().label, 'Mendengarkan…', 'tanpa argumen aman; tidak pernah "Tanya Avara"')

/* Waktu gerak: buka lebih panjang dan melambat di akhir, tutup lebih cepat. */
eq([PILL_OPEN_MS, PILL_CLOSE_MS], [320, 220], 'durasi buka/tutup')

/* Lingkaran tumbuh dari tombol AI (pusat 20,-30 relatif pil) sampai menutupi pil 80×50.
   Jarak terjauh: 60 px ke kanan dan 80 px ke bawah → radius akhir 100 (3-4-5). */
const rect = { left: 0, top: 0, width: 80, height: 50 }
const origin = { left: -2, top: -52, width: 44, height: 44 }
eq(pillMorph(origin, rect), { ox: 20, oy: -30, r0: 22, r1: 100 }, 'asal & radius animasi pil')
eq(pillMorph(null, rect), null, 'tanpa asal: tidak ada animasi morph')
eq(pillMorph(origin, { left: 0, top: 0, width: 0, height: 50 }), null, 'pil belum terukur: aman')

console.log(`voice-pill: ${n} ok`)
