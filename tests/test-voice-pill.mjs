/* Isi pil asisten suara. Jalankan: `node tests/test-voice-pill.mjs` */
import assert from 'node:assert/strict'
import { ASK_EXAMPLES, PILL_CLOSE_MS, PILL_HALO, PILL_OPEN_MS, VOICE_FLUSH_MS, VOICE_HOLD_MS, VOICE_SILENCE_MS, VOICE_TAP_GUARD_MS, askPlaceholder, askValue, canSend, dismissAllowed, joinDraft, pillMorph, pillState } from '../src/lib/view/voicePill.js'

let n = 0
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n += 1 }

eq(pillState({ text: '  catat kopi dua puluh ribu ' }), { label: 'catat kopi dua puluh ribu', heard: 'catat kopi dua puluh ribu' }, 'sudah bicara: tulisan diganti kalimat, dirapikan')
eq(pillState({}), { label: 'Mendengarkan…', heard: '' }, 'belum bicara: Mendengarkan')
eq(pillState({ text: '   ' }).label, 'Mendengarkan…', 'teks kosong dianggap belum bicara')
eq(pillState().label, 'Mendengarkan…', 'tanpa argumen aman; tidak pernah "Tanya Avara"')

/* Waktu gerak: buka lebih panjang dan melambat di akhir, tutup lebih cepat. */
eq([PILL_OPEN_MS, PILL_CLOSE_MS], [320, 220], 'durasi buka/tutup')
eq(PILL_HALO, 36, 'ruang cahaya & bayangan di luar tepi pil')

/* Lingkaran tumbuh dari tombol AI (pusat 24,-4 relatif pil) sampai menutupi pil 48×40
   ditambah halo. Jarak terjauh: (24+36) ke kanan dan (44+36) ke bawah → radius 100 (3-4-5). */
const rect = { left: 0, top: 0, width: 48, height: 40 }
const origin = { left: 2, top: -26, width: 44, height: 44 }
eq(pillMorph(origin, rect), { ox: 24, oy: -4, r0: 22, r1: 100 }, 'asal & radius animasi pil + halo')
eq(pillMorph(null, rect), null, 'tanpa asal: tidak ada animasi morph')
eq(pillMorph(origin, { left: 0, top: 0, width: 0, height: 50 }), null, 'pil belum terukur: aman')

/* Penjaga klik penutup: ketukan yang menyusul setelah tombol AI dilepas tidak boleh menutup pil. */
eq([VOICE_TAP_GUARD_MS, VOICE_SILENCE_MS, VOICE_FLUSH_MS, VOICE_HOLD_MS], [600, 1500, 900, 350], 'waktu perilaku suara')
eq(dismissAllowed(1000, Infinity), false, 'tombol AI masih ditekan: klik penutup diabaikan')
eq(dismissAllowed(1000, 1000 + VOICE_TAP_GUARD_MS), false, 'baru dilepas: klik susulan diabaikan')
eq(dismissAllowed(1000 + VOICE_TAP_GUARD_MS, 1000 + VOICE_TAP_GUARD_MS), true, 'lewat masa jaga: gelombang/area gelap menutup')
eq(dismissAllowed(5000, 0), true, 'tanpa penjagaan: menutup seperti biasa')

/* Kolom ketik (ketuk tombol AI): isi kolom, dikte, dan tombol kirim. */
eq(joinDraft('berapa', 'pengeluaran bulan ini'), 'berapa pengeluaran bulan ini', 'dikte disambung setelah ketikan dengan satu spasi')
eq(joinDraft('  ', ' bulan ini '), 'bulan ini', 'draf kosong tidak menambah spasi')
eq(joinDraft('catat kopi', ''), 'catat kopi', 'dikte kosong tidak mengubah draf')
eq(joinDraft(null, undefined), '', 'null/undefined aman')
eq(askValue({ draft: 'catat', heard: 'kopi 9000', dictating: true }), 'catat kopi 9000', 'saat dikte: ketikan + kalimat yang terdengar')
eq(askValue({ draft: 'catat', heard: 'kopi 9000', dictating: false }), 'catat', 'bukan dikte: hanya ketikan (suara sisa tidak ikut)')
eq(askValue({ draft: '', heard: '', dictating: true }), '', 'dikte belum ada suara: kolom kosong')
eq(askValue(), '', 'tanpa argumen aman')
eq([canSend(''), canSend('   '), canSend(null), canSend(' saldo BCA ')], [false, false, false, true], 'tombol kirim aktif hanya bila ada teks')
eq([askPlaceholder(), askPlaceholder({ follow: true }), askPlaceholder({ dictating: true }), askPlaceholder({ dictating: true, follow: true })],
  ['Tanya atau catat…', 'Tanya lanjutan…', 'Mendengarkan…', 'Mendengarkan…'], 'placeholder kolom: pil, lanjutan, dikte')
eq(ASK_EXAMPLES.length > 0 && ASK_EXAMPLES.every((c) => c.label && canSend(c.text)), true, 'contoh pertanyaan punya label dan teks')

console.log(`voice-pill: ${n} ok`)
