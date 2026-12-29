import { useRef } from 'react'
import { pullY, shouldDismiss, velocityOf } from './motion'
import { gerakMs } from './gerak'

/* Tarik pegangan lembar ke bawah untuk menutup (BottomSheet, animasi CSS).
   Memakai properti CSS `translate`, bukan `transform`, supaya tidak bertabrakan dengan
   animasi naik/turun lembar. Durasi mengikuti tingkat Animasi (`gerakMs`). */
export function useSheetDrag(panel, onClose) {
  const grab = useRef(null)
  const move = (v, smooth) => {
    const el = panel.current
    if (!el) return
    const ms = gerakMs(280)
    el.style.transition = smooth && ms > 0 ? `translate ${ms}ms cubic-bezier(.2,.9,.25,1), scale ${ms}ms cubic-bezier(.2,.9,.25,1)` : 'none'
    el.style.translate = `0 ${v}px`
    /* Sedikit mengecil mengikuti tarikan, senada dengan gerak bukanya. */
    el.style.scale = String(1 - Math.min(Math.max(v, 0), 300) / 2500)
  }
  const end = (e) => {
    const g = grab.current
    if (!g || g.id !== e.pointerId) return
    grab.current = null
    const dy = pullY(e.clientY - g.y0)
    if (e.type !== 'pointercancel' && shouldDismiss(dy, velocityOf(g.samples))) {
      onClose()
      /* Bila pemanggil menolak menutup, lembar kembali ke tempatnya. */
      setTimeout(() => move(0, true), gerakMs(400))
    } else move(0, true)
  }
  return {
    onPointerDown: (e) => {
      if (!onClose || (e.pointerType === 'mouse' && e.button !== 0)) return
      e.currentTarget.setPointerCapture?.(e.pointerId)
      grab.current = { id: e.pointerId, y0: e.clientY, samples: [{ y: e.clientY, t: e.timeStamp }] }
    },
    onPointerMove: (e) => {
      const g = grab.current
      if (!g || g.id !== e.pointerId) return
      move(pullY(e.clientY - g.y0), false)
      g.samples.push({ y: e.clientY, t: e.timeStamp })
      if (g.samples.length > 6) g.samples.shift()
    },
    onPointerUp: end,
    onPointerCancel: end,
  }
}
