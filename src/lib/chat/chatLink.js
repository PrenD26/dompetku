/* Tautan akun chat — bagian murni (tanpa Supabase) supaya gampang diuji.

   Token dibuat di klien dan disimpan ke `chat_link_tokens` (RLS: hanya milik
   sendiri). Bot memvalidasi token itu, lalu menulis `chat_links`. Tidak ada
   OTP dan tidak ada nomor telepon yang perlu diketik manual.

   Bot dinyalakan lewat `VITE_TELEGRAM_BOT` (username tanpa @). Kalau kosong,
   baris "Catat lewat chat" disembunyikan — jangan menampilkan tombol yang
   menuju bot yang belum ada. */

import {
  TOKEN_ALPHABET, TOKEN_LENGTH, TOKEN_RE, isToken, newToken,
} from '../../../supabase/functions/_shared/chat/token.js'

export { TOKEN_ALPHABET, TOKEN_LENGTH, TOKEN_RE, isToken, newToken }

export const TOKEN_TTL_MS = 10 * 60 * 1000

export function telegramBot() {
  const value = import.meta.env?.VITE_TELEGRAM_BOT
  return String(value ?? '').trim().replace(/^@/, '').toLowerCase()
}

export const telegramEnabled = () => telegramBot().length > 0

export function telegramUrl(token) {
  const bot = telegramBot()
  if (!bot || !isToken(token)) return null
  return `https://t.me/${bot}?start=${encodeURIComponent(String(token).toUpperCase())}`
}

/* Token yang ditampilkan ke pengguna selalu huruf besar. */
export const normalizeToken = (token) => String(token ?? '').trim().toUpperCase()
