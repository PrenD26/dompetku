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
