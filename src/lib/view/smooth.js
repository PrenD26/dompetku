import { createContext } from 'react'

/* Animasi tinggi yang dipakai bersama oleh `CardStack` dan `AnimatedHeight`.
   Tujuannya satu: perubahan tinggi apa pun (ganti tab, data masuk, teks
   membungkus) tidak terasa seperti loncatan. */

export const SMOOTH_MS = 260
export const SMOOTH_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'

export const reduced = () => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

/* Di dalam `CardStack`, tinggi sudah dianimasikan oleh wadah tumpukan. Kalau
   anak di dalamnya (mis. tab Siklus) ikut menganimasikan dirinya, dua animasi
   bertumpuk: wadah mengejar target yang masih bergerak, lalu terasa lambat dan
   isinya terpotong. Konteks ini memberi tahu anak supaya diam. */
export const InStack = createContext(false)

/* Atur tinggi elemen. `animate` hanya berlaku bila elemen sudah punya tinggi
   sebelumnya (tampilan pertama tidak dianimasikan) dan pengguna tidak meminta
   gerak dikurangi. Tanpa `animate` (mis. mengikuti gulir jari) transisi
   dimatikan supaya tinggi menempel ke jari, tanpa tertinggal. */
export function setHeight(el, px, animate = false) {
  if (!el) return false
  const next = `${px}px`
  if (el.style.height === next) return false
  const had = el.style.height !== ''
  const go = animate && had && !reduced()
  el.style.transition = go ? `height ${SMOOTH_MS}ms ${SMOOTH_EASE}` : 'none'
  el.style.height = next
  return go
}
