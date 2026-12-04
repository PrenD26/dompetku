/* Kata pemanggil AvaraAI. AI hanya boleh dipanggil bila ucapan diawali
   "Hai Avara"; tanpa itu semua ucapan diproses parser di HP (gratis, tanpa token).

   Kata pemanggil SELALU dibuang dari ucapan sebelum diproses, bahkan saat AvaraAI
   dimatikan, supaya "hai avara" tidak ikut masuk ke catatan atau kata kunci Cari.

   Pengenal suara sering menulis nama dengan ejaan berbeda (\"avarra\", \"a vara\"),
   jadi beberapa ejaan umum diterima. Murni (tanpa React/DOM/jaringan); diuji lewat
   `node tests/test-voice-wake.mjs`. */

import { needsNiat } from './voiceNiat.js'

const WAKE = /^\s*(?:hai|hi|hay|hei|hey|halo|hallo)\b[\s,.!?]*(?:avara|avarra|avera|afara|a\s+vara)\b[\s,.!?:;-]*/i

export const WAKE_EXAMPLE = 'Hai Avara, kemarin beli kopi 9000 di Ferosa pakai BCA'

/** "Hai Avara, catat ..." → { wake: true, text: 'catat ...' }. Tanpa kata pemanggil: wake false, teks apa adanya. */
export function splitWake(text) {
  const raw = String(text ?? '')
  const m = WAKE.exec(raw)
  if (!m) return { wake: false, text: raw.trim() }
  return { wake: true, text: raw.slice(m[0].length).trim() }
}

/** Siapa yang menangani ucapan yang TIDAK dikenali parser lokal:
 *   'local' → lanjut seperti biasa (pencarian); AI tidak disentuh
 *   'off'   → pengguna memanggil AI tetapi AvaraAI dimatikan di Pengaturan
 *   'ask'   → kirim ke AvaraAI
 *  Tanpa "Hai Avara", jawabannya selalu 'local'. Dengan "Hai Avara", nominal tidak
 *  lagi wajib (pelunasan hutang boleh tanpa nominal); sisanya aturan `needsNiat`. */
export function aiRoute({ wake, enabled, text, result }) {
  if (!wake) return 'local'
  if (!needsNiat(text, result, { wake: true })) return 'local'
  return enabled ? 'ask' : 'off'
}
