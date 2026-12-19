/* Pantulan kecil di tepi gulir sheet (atas/bawah).
   Dipasang pada elemen yang bisa digulir (panel sheet). Saat gulir mencapai ujung, panel
   digerakkan sedikit lalu kembali lewat Web Animations API pada properti `translate` —
   properti terpisah, jadi tidak bertabrakan dengan `transform` animasi `anim-swipe`
   (menambah kelas animasi akan menimpa shorthand `animation` dan memutar ulang slide-in).
   Mendengar gulir (momentum tiba di tepi), roda tetikus, dan sentuhan (menarik melewati tepi).
   Tidak aktif saat pengguna memilih gerak Mati (`reduced()`). */

import { useEffect } from 'react'
import { edgeHit, overscrollSide } from './motion.js'
import { gerakMs, reduced } from './gerak.js'

const COOLDOWN = 450
const TOUCH_PULL = 10
const WHEEL_REST = 160
const DUR = 420
const EASE = 'cubic-bezier(.22, 1, .36, 1)'
const FRAMES = {
  top: [
    { translate: '0 0' },
    { translate: '0 6px', offset: 0.35 },
    { translate: '0 -1.5px', offset: 0.7 },
    { translate: '0 0' },
  ],
  bottom: [
    { translate: '0 0' },
    { translate: '0 -5px', offset: 0.35 },
    { translate: '0 1.5px', offset: 0.7 },
    { translate: '0 0' },
  ],
}

/* Apakah target ada di dalam penggulir lain (daftar/picker di dalam sheet)? Kalau ya,
   gestur itu milik penggulir dalam, bukan sheet, jadi jangan dipantulkan. */
function innerScroller(target, root) {
  let n = target && typeof target.closest === 'function' ? target : null
  while (n && n !== root) {
    if (n.scrollHeight > n.clientHeight + 1) {
      const oy = getComputedStyle(n).overflowY
      if (oy === 'auto' || oy === 'scroll' || oy === 'overlay') return n
    }
    n = n.parentElement
  }
  return null
}

export function useEdgeBounce(ref) {
  useEffect(() => {
    const el = ref.current
    if (!el || reduced()) return undefined

    let prev = el.scrollTop
    let lastAt = -COOLDOWN
    let touch = null
    let wheelLock = false
    let wheelTimer = 0
    let anim = null

    const maxOf = () => el.scrollHeight - el.clientHeight
    const fire = (side) => {
      if (!side || typeof el.animate !== 'function') return
      const now = Date.now()
      if (now - lastAt < COOLDOWN) return
      lastAt = now
      anim?.cancel()
      const ms = gerakMs(DUR)
      if (!(ms > 0)) return
      anim = el.animate(FRAMES[side], { duration: ms, easing: EASE })
    }

    const onScroll = () => {
      const cur = el.scrollTop
      if (Math.abs(cur - prev) >= 0.5) {
        fire(edgeHit(prev, cur, maxOf()))
        prev = cur
      }
    }
    const onWheel = (e) => {
      if (!e.deltaY || innerScroller(e.target, el)) return
      if (!wheelLock) {
        const side = overscrollSide({ top: el.scrollTop, max: maxOf(), delta: e.deltaY })
        if (side) { wheelLock = true; fire(side) }
      }
      clearTimeout(wheelTimer)
      wheelTimer = setTimeout(() => { wheelLock = false }, WHEEL_REST)
    }
    const onTouchStart = (e) => {
      if (e.touches.length !== 1 || innerScroller(e.target, el)) { touch = null; return }
      touch = { y: e.touches[0].clientY, fired: false }
    }
    const onTouchMove = (e) => {
      if (!touch || touch.fired || e.touches.length !== 1) return
      const dy = e.touches[0].clientY - touch.y
      if (Math.abs(dy) < TOUCH_PULL) return
      const side = overscrollSide({ top: el.scrollTop, max: maxOf(), delta: -dy })
      if (side) { touch.fired = true; fire(side) }
    }
    const onTouchEnd = () => { touch = null }

    el.addEventListener('scroll', onScroll, { passive: true })
    el.addEventListener('wheel', onWheel, { passive: true })
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: true })
    el.addEventListener('touchend', onTouchEnd, { passive: true })
    el.addEventListener('touchcancel', onTouchEnd, { passive: true })
    return () => {
      clearTimeout(wheelTimer)
      anim?.cancel()
      el.removeEventListener('scroll', onScroll)
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [ref])
}
