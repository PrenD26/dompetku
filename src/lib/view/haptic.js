/* Getar (haptik). Satu sakelar di Preferensi → Suara & getar yang berlaku untuk
   semua getaran aplikasi, supaya tidak ada pemanggil yang lupa memeriksanya.

   Bawaan: nyala. Perangkat tanpa `navigator.vibrate` (mis. iPhone) diam saja. */

const KEY = 'avara:haptic'

export const hapticOn = () => {
  try { return localStorage.getItem(KEY) !== 'off' } catch { return true }
}

export function setHaptic(on) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off') } catch { /* mode privat */ }
}

/** Getarkan `pattern` (ms atau pola) bila sakelar nyala. Mengembalikan true bila diminta. */
export function buzz(pattern = 10) {
  if (!hapticOn()) return false
  try { return typeof navigator !== 'undefined' && !!navigator.vibrate?.(pattern) } catch { return false }
}

/* Kosakata getar aplikasi. Pemanggil menyebut MAKSUDNYA, bukan milidetik, supaya rasanya seragam
   dan bisa disetel di satu tempat. Pola = [getar, jeda, getar, …] dalam ms.
   - tick    : ketukan paling halus — tombol angka, hapus satu angka, geseran bertahap
   - tap     : ketukan biasa — tombol aksi, buka/tutup menu, pilihan di lembar
   - select  : berpindah pilihan — tab, segmen, sakelar
   - press   : tekanan mantap — Simpan, jepret kamera, menahan tombol Catat
   - heavy   : tindakan berat — hapus semua, konfirmasi tindakan berbahaya
   - success / warning / error / info : sama dengan jenis toast, jadi toast tinggal memanggil jenisnya */
export const PATTERNS = Object.freeze({
  tick: 6,
  tap: 10,
  select: 14,
  press: 20,
  heavy: 32,
  info: 8,
  success: [14, 40, 22],
  warning: [22, 50, 22],
  error: [32, 50, 32, 50, 48],
})

/* Dua getaran yang datang berdekatan (mis. toast galat sekaligus pesan galat di formulir) menyatu
   jadi satu, bukan saling menimpa dan terasa seperti gagap. */
const MIN_GAP_MS = 30
let lastAt = 0

/** Getarkan menurut maksud (`PATTERNS`). Jenis tak dikenal = `tap`. True bila getaran diminta. */
export function haptic(kind = 'tap') {
  const now = Date.now()
  if (now - lastAt < MIN_GAP_MS) return false
  const ok = buzz(Object.hasOwn(PATTERNS, kind) ? PATTERNS[kind] : PATTERNS.tap)
  if (ok) lastAt = now
  return ok
}
