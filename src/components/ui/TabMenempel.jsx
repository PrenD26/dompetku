import { useEffect, useRef, useState } from 'react'

/* Tab atas halaman (Anggaran | Tujuan, Portofolio | Pasar | Riwayat) yang menempel di bawah bilah header.
   Isi halaman yang tergulir naik tidak boleh terlihat di atas tab: bilah header baru opak setelah digulir
   jauh dan di bawahnya memudar, jadi saat jari masih menempel teks isi tembus sampai ke gir, tab, bahkan
   judul kecil. Karena itu begitu tab menempel, selapis latar `--base` dibentangkan dari tab sampai tepi
   atas layar (termasuk area status bar). Lapisan ini sengaja TIDAK ada selagi tab masih di tempat
   asalnya, sebab di sana judul besar ada tepat di atasnya.
   Menempel dideteksi lewat penanda setinggi 1 px tepat di atas tab (`IntersectionObserver`), bukan
   dengan mendengarkan gulir. `children` = tablist (dan tombol lain yang menumpang di atasnya, mis. gir);
   `className` dipasang di pembungkus yang menempel. */
export default function TabMenempel({ children, className = '' }) {
  const penanda = useRef(null)
  const bungkus = useRef(null)
  const [nempel, setNempel] = useState(false)

  useEffect(() => {
    const p = penanda.current
    const b = bungkus.current
    if (!p || !b || typeof IntersectionObserver === 'undefined') return undefined
    let io = null
    const pasang = () => {
      io?.disconnect()
      /* `top` hasil hitungan (aman-atas + tinggi bilah) sudah berupa piksel; di laptop 0. */
      const top = Math.round(parseFloat(getComputedStyle(b).top) || 0)
      io = new IntersectionObserver(([e]) => {
        setNempel(!e.isIntersecting && e.boundingClientRect.top < top)
      }, { rootMargin: `-${top}px 0px 0px 0px`, threshold: 0 })
      io.observe(p)
    }
    pasang()
    window.addEventListener('resize', pasang)
    return () => { io?.disconnect(); window.removeEventListener('resize', pasang) }
  }, [])

  return (
    <>
      <div ref={penanda} aria-hidden="true" className="-mb-px mt-3 h-px" />
      <div ref={bungkus} className={'sticky top-[calc(env(safe-area-inset-top)+56px)] z-10 lg:top-0 ' + className}>
        <span aria-hidden="true" data-nempel={nempel ? 'true' : 'false'}
              className="pointer-events-none absolute -inset-x-3 bottom-full h-[calc(env(safe-area-inset-top)+56px)] bg-[var(--base)] lg:hidden"
              style={{ opacity: nempel ? 1 : 0 }} />
        {children}
      </div>
    </>
  )
}
