/* Gerak lembar (buka, tutup, tarik pegangan) lewat WAAPI di compositor.
   Dipakai `Modal` (`SheetModal`) dan `Sheet float`; `closing` dikendalikan pemanggil
   (`useHeldPanel`/`useExitAnim`), sedangkan `onClose` boleh menolak (tidak mengubah
   `closing`): lembar lalu kembali sendiri. Posisi visual dibaca ulang supaya tutup di
   tengah tarikan melanjutkan dari posisi jari, bukan melompat ke awal. */
import { useEffect, useLayoutEffect, useRef } from 'react'
import { SHEET, dimFor, pullY, sheetFrame, shouldDismiss, velocityOf } from './motion.js'
import { reduced } from './gerak.js'

const farY = () => (typeof window === 'undefined' ? 800 : window.innerHeight)

export function useSheetMotion(panel, scrim, { closing = false, onClose, active = true } = {}) {
  const anims = useRef([])
  const yRef = useRef(reduced() ? 0 : farY())
  const grab = useRef(null)
  const closingRef = useRef(closing)
  closingRef.current = closing
  const backTimer = useRef(0)

  const cancel = () => {
    for (const a of anims.current) { try { a.cancel() } catch { /* sudah selesai */ } }
    anims.current = []
  }
  const readY = () => {
    const el = panel.current
    const t = el ? getComputedStyle(el).transform : ''
    if (t && t !== 'none') {
      try { return new DOMMatrixReadOnly(t).m42 || 0 } catch { /* peramban lama */ }
    }
    return yRef.current
  }
  const paint = (v) => {
    const el = panel.current
    if (el) el.style.transform = sheetFrame(v, farY()).transform
    if (scrim?.current) scrim.current.style.opacity = String(dimFor(v, farY()))
  }
  const slide = (to, tr, keep) => {
    const el = panel.current
    if (!el) return
    const far = farY()
    const from = readY()
    cancel()
    el.style.transform = ''
    if (scrim?.current) scrim.current.style.opacity = ''
    yRef.current = to
    if (!(tr.duration > 0)) return
    const fill = keep ? 'forwards' : 'backwards'
    anims.current = [el.animate([sheetFrame(from, far), sheetFrame(to, far)], { duration: tr.duration, easing: tr.ease, fill })]
    if (scrim?.current) {
      anims.current.push(scrim.current.animate(
        [{ opacity: dimFor(from, far) }, { opacity: dimFor(to, far) }],
        { duration: tr.duration, easing: 'linear', fill },
      ))
    }
  }

  useLayoutEffect(() => {
    if (!active) return undefined
    const el = panel.current
    if (!el) return undefined
    if (reduced()) {
      cancel()
      yRef.current = 0
      el.style.transform = ''
      if (scrim?.current) scrim.current.style.opacity = ''
      return undefined
    }
    slide(closing ? farY() : 0, closing ? SHEET.close : SHEET.open, closing)
    return undefined
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing, active])

  useEffect(() => () => {
    clearTimeout(backTimer.current)
    cancel()
  }, [])

  const end = (e) => {
    const g = grab.current
    if (!g || g.id !== e.pointerId) return
    grab.current = null
    if (e.type !== 'pointercancel' && onClose && shouldDismiss(yRef.current, velocityOf(g.samples))) {
      onClose()
      /* Bila pemanggil menolak menutup, `closing` tetap false: kembalikan lembar. */
      backTimer.current = setTimeout(() => {
        if (!closingRef.current) slide(0, SHEET.back, false)
      }, 120)
    } else {
      slide(0, SHEET.back, false)
    }
  }

  return {
    onPointerDown: (e) => {
      if (!active || !onClose || closingRef.current) return
      if (e.pointerType === 'mouse' && e.button !== 0) return
      clearTimeout(backTimer.current)
      const y0 = readY()
      cancel()
      yRef.current = y0
      paint(y0)
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* tak didukung: gestur tetap jalan */ }
      grab.current = { id: e.pointerId, y0: e.clientY, base: y0, samples: [{ y: e.clientY, t: e.timeStamp }] }
    },
    onPointerMove: (e) => {
      const g = grab.current
      if (!g || g.id !== e.pointerId) return
      const v = pullY(g.base + (e.clientY - g.y0))
      yRef.current = v
      paint(v)
      g.samples.push({ y: e.clientY, t: e.timeStamp })
      if (g.samples.length > 6) g.samples.shift()
    },
    onPointerUp: end,
    onPointerCancel: end,
  }
}
