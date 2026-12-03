/* Token tautan akun chat — satu sumber untuk bot dan aplikasi.

   Alfabet tanpa 0/1/I/L/O supaya tidak salah baca saat diketik ulang dari
   layar ke Telegram. 31 karakter × 8 = ±8,5 × 10^11 kemungkinan; token hanya
   berlaku 10 menit dan sekali pakai, jadi tebakan buta tidak praktis.

   `crypto.getRandomValues` tersedia di browser, Deno, dan Node 19+, jadi modul
   ini bisa diuji tanpa browser. */

export const TOKEN_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
export const TOKEN_LENGTH = 8
export const TOKEN_RE = new RegExp(`^[${TOKEN_ALPHABET}]{${TOKEN_LENGTH}}$`)

/* Pembagian byte dengan penolakan: 256 = 8 × 31 + 8, jadi byte ≥ 248 dibuang
   agar setiap karakter punya peluang yang sama (tanpa bias modulo). */
export function newToken(length = TOKEN_LENGTH, random = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  let out = ''
  while (out.length < length) {
    const bytes = random(length - out.length + 4)
    for (const b of bytes) {
      if (b >= 248) continue
      out += TOKEN_ALPHABET[b % TOKEN_ALPHABET.length]
      if (out.length === length) break
    }
  }
  return out
}

export const isToken = (value) => TOKEN_RE.test(String(value ?? '').toUpperCase())
