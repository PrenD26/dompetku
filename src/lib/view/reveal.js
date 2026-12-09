import { animate } from 'motion/react'
import { REVEAL, revealDelay, shouldHide } from './motion'
import { reduced } from './smooth'
import { gerakPenuh } from './gerak'

/* Sisi DOM dari "muncul saat digulir" (aturannya murni di lib/view/motion.js, dites di
   tests/test-motion.mjs). Satu IntersectionObserver dipakai bersama semua elemen.

   Aman bila gagal: tanpa IntersectionObserver atau dengan gerak dikurangi, tidak ada yang disembunyikan.
   Gaya sementara (opacity/transform) selalu dibersihkan setelah animasi, jadi tidak ada transform
   tertinggal (transform pada leluhur mematikan `position: fixed` keturunan). */

const pending = new Map() /* elemen -> fungsi yang menjalankan animasinya */
let io = null

function observer() {
  if (io) return io
  io = new IntersectionObserver((entries) => {
    let i = 0
    for (const e of entries) {
      if (!e.isIntersecting) continue
      const run = pending.get(e.target)
      if (!run) continue
      pending.delete(e.target)
      io.unobserve(e.target)
      run(revealDelay(i))
      i += 1
    }
  }, { rootMargin: REVEAL.margin, threshold: 0 })
  return io
}

/* Pasang pada satu elemen (di layout effect, sebelum frame pertama). Mengembalikan fungsi pelepas. */
export function watchReveal(el) {
  if (!el || typeof IntersectionObserver === 'undefined' || reduced() || !gerakPenuh()) return undefined
  if (!shouldHide(el.getBoundingClientRect(), window.innerHeight)) return undefined
  const from = `translateY(${REVEAL.dy}px)`
  const clear = () => { el.style.opacity = ''; el.style.transform = '' }
  let anim = null
  el.style.opacity = '0'
  el.style.transform = from
  pending.set(el, (delay) => {
    anim = animate(el, { opacity: [0, 1], transform: [from, 'translateY(0px)'] },
      { duration: REVEAL.duration, delay, ease: REVEAL.ease })
    anim.then(clear, clear)
  })
  observer().observe(el)
  return () => {
    pending.delete(el)
    io?.unobserve(el)
    try { anim?.stop() } catch { /* sudah selesai */ }
    clear()
  }
}
