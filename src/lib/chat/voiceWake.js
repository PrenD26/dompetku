/* Gerbang AvaraAI. Pengguna TIDAK perlu menyebut "Hai Avara": semua ucapan diproses lebih dulu
   di HP (parser perintah, kebiasaan suara, pelajaran yang tersimpan, kosakata bersama; gratis,
   tanpa token), dan AI baru dipanggil bila ucapan tidak dipahami tetapi jelas berupa perintah
   (lihat `needsNiat`).

   "Hai Avara" masih boleh diucapkan (kebiasaan lama atau sekadar sopan): kata itu SELALU dibuang
   dari ucapan sebelum diproses, bahkan saat AvaraAI dimatikan, supaya tidak ikut masuk ke catatan
   atau kata kunci Cari. Menyebutnya hanya melonggarkan syarat (nominal tak wajib) dan memunculkan
   pesan bila AvaraAI dimatikan atau AI tidak bisa membantu.

   Pengenal suara sering salah dengar nama ("apara", "avarra", "a vara"), jadi ejaan
   yang selisih satu huruf dari "avara" ikut diterima. Murni (tanpa React/DOM/jaringan); diuji lewat
   `node tests/test-voice-wake.mjs`. */

import { needsNiat } from './voiceNiat.js'

const GREET = /^\s*(?:hai|hi|hay|hei|hey|halo|hallo)[\s,.!?]*/i
const WORD = /^([a-z]+)[\s,.!?:;-]*/i
const NAME = 'avara'

/* Selisih huruf paling sedikit (Levenshtein). Kata pendek, jadi cukup baris demi baris. */
function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[b.length]
}

/* Pengenal suara sering salah dengar nama ("apara", "afara", "avera", "avarra"): selisih satu huruf
   dari "avara" dianggap sama. Dua huruf tidak, supaya kata biasa ("kara", "para") tidak ikut terpicu. */
const isName = (w) => w.length >= 4 && w.length <= 6 && distance(w.toLowerCase(), NAME) <= 1

export const VOICE_EXAMPLE = 'Kemarin beli kopi 9000 di Ferosa pakai BCA'

/** "Hai Avara, catat ..." → { wake: true, text: 'catat ...' }. Tanpa kata pemanggil: wake false, teks apa adanya.
 *  Nama boleh terpecah dua kata ("a vara", "a para") atau menempel pada sapaan ("haiavara"). */
export function splitWake(text) {
  const raw = String(text ?? '')
  const none = { wake: false, text: raw.trim() }
  const g = GREET.exec(raw)
  if (!g) return none
  const rest = raw.slice(g[0].length)
  const w1 = WORD.exec(rest)
  if (!w1) return none
  if (isName(w1[1])) return { wake: true, text: rest.slice(w1[0].length).trim() }
  const rest2 = rest.slice(w1[0].length)
  const w2 = WORD.exec(rest2)
  if (w2 && isName(w1[1] + w2[1])) return { wake: true, text: rest2.slice(w2[0].length).trim() }
  return none
}

/** Siapa yang menangani ucapan yang TIDAK dikenali parser lokal:
 *   'local' → lanjut seperti biasa (pencarian); AI tidak disentuh
 *   'off'   → pengguna menyebut "Hai Avara" tetapi AvaraAI dimatikan di Pengaturan
 *   'ask'   → kirim ke AvaraAI
 *  Yang menentukan hanya `needsNiat` (ucapan tak dikenali tetapi jelas perintah) dan saklar AvaraAI.
 *  Saklar mati tanpa "Hai Avara" → 'local' diam-diam (pengguna tidak minta AI, jadi tak perlu ditegur). */
export function aiRoute({ wake = false, enabled, text, result }) {
  if (!needsNiat(text, result, { wake })) return 'local'
  if (enabled) return 'ask'
  return wake ? 'off' : 'local'
}
