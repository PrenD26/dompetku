import { useContext, useLayoutEffect, useRef } from 'react'
import { InStack, setHeight } from '../../lib/view/smooth'

/* Pembungkus yang menganimasikan tinggi sesuai isinya. Isi diukur dengan
   ResizeObserver, jadi perubahan apa pun — ganti tab, daftar bertambah, teks
   membungkus — beranimasi, bukan melompat.

   - Tinggi tampilan pertama tidak dianimasikan (tidak ada yang berubah).
   - `overflow: hidden` hanya menyala selama animasi berjalan, supaya cincin
     fokus dan bayangan anak tidak terpotong saat diam.
   - Di dalam `CardStack` komponen ini diam (lihat `InStack`): wadah tumpukan
     yang menganimasikan tinggi, supaya tidak ada dua animasi yang bertumpuk.
   - Tanpa ResizeObserver tinggi dibiarkan otomatis (tanpa animasi). */
export default function AnimatedHeight({ children, className = '' }) {
  const stacked = useContext(InStack)
  const outer = useRef(null)
  const inner = useRef(null)

  useLayoutEffect(() => {
    const o = outer.current
    const i = inner.current
    if (stacked || !o || !i || typeof ResizeObserver === 'undefined') return undefined

    const fit = () => {
      const h = i.offsetHeight
      if (!h) return
      if (setHeight(o, h, true)) o.style.overflow = 'hidden'
    }
    const done = (e) => {
      if (e.target === o && e.propertyName === 'height') o.style.overflow = ''
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(i)
    o.addEventListener('transitionend', done)
    o.addEventListener('transitioncancel', done)
    return () => {
      ro.disconnect()
      o.removeEventListener('transitionend', done)
      o.removeEventListener('transitioncancel', done)
      o.style.height = ''
      o.style.transition = ''
      o.style.overflow = ''
    }
  }, [stacked])

  return (
    <div ref={outer} className={className}>
      <div ref={inner} className="flow-root">{children}</div>
    </div>
  )
}
