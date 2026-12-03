import { useEffect, useState } from 'react'

/* Alat diagnosa "kedip saat ganti tab" — hanya aktif dengan `?navdebug=1`.

   Garis magenta 1 px di seluruh tepi layar membuat frame yang gagal ter-paint
   kelihatan jelas di rekaman layar 60 fps. Angka di tengah atas menunjukkan
   apakah address bar Chrome ikut berubah (visualViewport) tepat saat kedip:
   kalau `vv` berubah bersamaan dengan kedip, penyebabnya bukan blur CSS tapi
   hitung ulang viewport. `Δ` menghitung berapa kali resize/scroll terjadi
   sejak halaman dibuka.

   Aman ditinggal di kode: tanpa flag ini komponen tidak dirender sama sekali. */

const read = () => ({
  vv: Math.round(window.visualViewport?.height ?? window.innerHeight),
  cl: document.documentElement.clientHeight,
  y: Math.round(window.scrollY),
  w: window.innerWidth,
  h: window.innerHeight,
})

export default function NavDebug() {
  const [s, setS] = useState(() => ({ ...read(), n: 0 }))

  useEffect(() => {
    let n = 0
    const on = () => setS({ ...read(), n: ++n })
    window.addEventListener('resize', on)
    window.addEventListener('scroll', on, { passive: true })
    const vv = window.visualViewport
    vv?.addEventListener('resize', on)
    return () => {
      window.removeEventListener('resize', on)
      window.removeEventListener('scroll', on)
      vv?.removeEventListener('resize', on)
    }
  }, [])

  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-0 z-[120] border border-fuchsia-500" />
      <div className="pointer-events-none fixed left-1/2 top-2 z-[120] -translate-x-1/2 rounded-lg bg-black/80 px-2 py-1 font-mono text-[10px] leading-tight text-white">
        vv {s.vv} · cl {s.cl} · y {s.y} · Δ{s.n} · {s.w}×{s.h}
      </div>
    </>
  )
}
