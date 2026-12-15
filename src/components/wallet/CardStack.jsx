import { useLayoutEffect, useRef, useState } from 'react'
import { InStack, reduced, setHeight } from '../../lib/view/smooth'

/* Tumpukan kartu: beberapa kartu berbagi satu slot dan digeser ke samping,
   seperti widget bertumpuk di iOS/Samsung. Halaman Ringkasan jadi jauh lebih
   pendek tanpa ada kartu yang dibuang.

   - Geser memakai scroll-snap bawaan browser (tanpa library, tanpa gestur
     buatan), jadi momentum dan batas tepi terasa native.
   - Melingkar: kartu terakhir disalin di depan dan kartu pertama di belakang,
     jadi geseran yang melewati ujung mendarat di salinan. Setelah gulir
     berhenti, posisi dilompatkan ke kartu aslinya - isinya identik, jadi
     lompatan itu tidak terlihat. Tanpa salinan, `scroll-snap` mati di ujung.
   - `data-no-swipe`: geser kiri/kanan di aplikasi ini juga dipakai untuk pindah
     menu (lib/swipe.js). Tanpa penanda ini, menggeser tumpukan malah pindah tab.
   - Tinggi wadah TIDAK mengikuti jari. Menulis `height` per frame membuat
     seluruh halaman di bawah tumpukan reflow tiap frame, di main thread, sementara
     scroll-snap berjalan di compositor: keduanya tidak sinkron dan geseran terasa
     patah-patah. Sekarang: saat digeser, wadah hanya DIPASTIKAN tidak lebih
     rendah dari dua kartu yang terlihat (`holdHeight`, hanya naik, dianimasikan);
     setelah snap, satu animasi ke tinggi kartu tujuan (`settleHeight`). Juga
     tidak membaca `offsetLeft` per event scroll (layout sinkron) dan tidak
     menulis `transform: scale()` + opacity per frame (raster ulang kartu).
     Stride/tinggi diukur sekali lewat `ResizeObserver`. Perubahan tinggi karena
     isi (ganti tab, data masuk) tetap dianimasikan `setHeight` (lib/smooth.js).
     Anak di dalam slide tidak boleh
     menganimasikan tingginya sendiri (`InStack`), kalau tidak dua animasi
     bertumpuk.
   - Wadah menembus padding halaman sampai tepi layar (`-mx-3 px-3`, dengan jarak
     antar-slide = padding itu), jadi kartu tetangga masuk dari tepi layar, bukan
     terpotong lurus di tepi kartu. Syaratnya pembungkus Ringkasan di Dashboard
     juga menembus padding yang sama (kalau tidak, tetap terpotong di sana).
   - Slide yang menjauh dari posisi diam memudar (`.stack-fade` di index.css).
     Itu timeline gulir CSS, bukan tulisan style per frame: opacity dianimasikan
     compositor, tanpa raster ulang kartu.
   - Titik di bawah adalah tombol sungguhan (bisa diketuk/keyboard), bukan hiasan.
   - `slides`: [{ id, label, node }]; `node` sudah elemen siap-render. */

/* Cadangan `scrollend` untuk Safari, hanya untuk lompatan salinan ujung. Tinggi
   tidak menunggu ini. */
const SETTLE_MS = 160

export default function CardStack({ slides, label = 'Tumpukan kartu', bleed = true }) {
  const ref = useRef(null)
  const slideEls = useRef([])
  const heights = useRef([])
  const stride = useRef(0)
  const frame = useRef(0)
  const settle = useRef(0)
  const [at, setAt] = useState(0)
  const n = slides.length
  const key = slides.map((s) => s.id).join('|')

  const loop = n > 1
  /* Urutan render: [salinan terakhir, kartu asli..., salinan pertama]. */
  const order = loop
    ? [n - 1, ...Array.from({ length: n }, (_, i) => i), 0]
    : Array.from({ length: n }, (_, i) => i)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const isLoop = n > 1
    const total = isLoop ? n + 2 : n
    const els = slideEls.current.slice(0, total)

    /* Ukur sekali per perubahan ukuran/isi, bukan per event scroll: `offsetLeft`
       setelah tulis `height` memaksa layout sinkron. */
    const record = () => {
      heights.current = els.map((e) => e?.offsetHeight ?? 0)
      stride.current = els[1] ? els[1].offsetLeft - els[0].offsetLeft : el.clientWidth || 0
    }
    /* Tinggi kartu pada posisi snap terdekat. */
    const targetAt = () => {
      const s = stride.current
      if (!s) return 0
      const k = Math.min(total - 1, Math.max(0, Math.round(el.scrollLeft / s)))
      return heights.current[k] || 0
    }
    /* Saat digeser: wadah cukup tidak lebih rendah dari dua kartu yang terlihat.
       Hanya naik, jadi tidak ada reflow per frame selama jari bergerak. */
    const holdHeight = () => {
      const s = stride.current
      const hs = heights.current
      if (!s || !hs.length) return
      const i = Math.max(0, Math.min(total - 2, Math.floor(el.scrollLeft / s)))
      const need = Math.max(hs[i] || 0, hs[i + 1] || 0)
      if (need > (parseFloat(el.style.height) || 0)) setHeight(el, need, true)
    }
    /* Setelah snap: satu animasi ke tinggi kartu tujuan. */
    const settleHeight = (animate = true) => {
      const h = targetAt()
      if (h) setHeight(el, h, animate)
    }
    const indexAt = () => {
      const s = stride.current
      if (!s) return 0
      const p = Math.min(total - 1, Math.max(0, Math.round(el.scrollLeft / s)))
      if (!isLoop) return p
      return p === 0 ? n - 1 : p === total - 1 ? 0 : p - 1
    }
    /* Hanya saat benar-benar sudah snap: pertengahan geseran juga boleh berhenti
       sejenak (timer), dan melompat di tengah dua kartu akan terlihat. */
    const recenter = () => {
      settle.current = 0
      const s = stride.current
      if (!isLoop || !s) return
      const p = el.scrollLeft / s
      const k = Math.round(p)
      if (Math.abs(p - k) > 0.02) return
      if (k <= 0) el.scrollLeft = n * s
      else if (k >= total - 1) el.scrollLeft = s
    }
    /* Cadangan `scrollend` (Safari): bila berhenti di posisi snap, rapikan tinggi
       lalu lompat dari salinan ujung. */
    const onIdle = () => {
      const s = stride.current
      if (s) {
        const p = el.scrollLeft / s
        if (Math.abs(p - Math.round(p)) <= 0.02) settleHeight()
      }
      recenter()
    }
    const onScroll = () => {
      if (!stride.current) return
      setAt(indexAt())
      if (!frame.current) {
        frame.current = requestAnimationFrame(() => {
          frame.current = 0
          holdHeight()
        })
      }
      if (isLoop) {
        clearTimeout(settle.current)
        settle.current = setTimeout(onIdle, SETTLE_MS)
      }
    }
    const onEnd = () => {
      clearTimeout(settle.current)
      if (frame.current) cancelAnimationFrame(frame.current)
      frame.current = 0
      settleHeight()
      recenter()
    }

    record()
    /* Mulai di kartu asli pertama, bukan di salinan depannya. */
    if (isLoop) el.scrollLeft = stride.current
    settleHeight(false)
    el.addEventListener('scroll', onScroll, { passive: true })
    el.addEventListener('scrollend', onEnd, { passive: true })

    let ro
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        const prev = stride.current
        const pos = prev ? el.scrollLeft / prev : 0
        record()
        /* Lebar berubah (rotasi): jaga posisi pecahan supaya titik dan tinggi
           tidak melompat ke kartu lain. */
        if (prev && stride.current && prev !== stride.current) el.scrollLeft = pos * stride.current
        setAt(indexAt())
        settleHeight()
      })
      els.forEach((e) => e && ro.observe(e))
    }
    return () => {
      clearTimeout(settle.current)
      if (frame.current) cancelAnimationFrame(frame.current)
      frame.current = 0
      el.removeEventListener('scroll', onScroll)
      el.removeEventListener('scrollend', onEnd)
      ro?.disconnect()
    }
  }, [key, n])

  const go = (k) => {
    const el = ref.current
    const s = stride.current
    if (!el || !s) return
    if (n > 1) {
      /* Sedang di salinan ujung (sebelum lompatan): pindah dulu ke aslinya. */
      const p = Math.round(el.scrollLeft / s)
      if (p === 0) el.scrollLeft = n * s
      else if (p === n + 1) el.scrollLeft = s
    }
    el.scrollTo({ left: ((n > 1 ? 1 : 0) + k) * s, behavior: reduced() ? 'auto' : 'smooth' })
  }

  return (
    /* `min-w-0 w-full`: tumpukan sering jadi anak flex/grid (baris Kecil). Tanpa ini
       lebar minimum otomatisnya = jumlah lebar SEMUA slide, wadah melebar melewati
       kolomnya, dan slide `w-full` ikut melebar lalu menimpa kartu di sebelahnya. */
    <div role="group" aria-roledescription="carousel" aria-label={label} data-no-swipe
         className="w-full min-w-0 max-w-full">
      {/* `items-start`: tiap kartu setinggi isinya; kartu pendek tidak ditarik
          memanjang. `px-0.5` memberi ruang agar cincin fokus tidak terpotong;
          `pb-3` memberi ruang bagi bayangan kartu (wadah memotong luapan). */}
      <div ref={ref}
           className={'hide-scroll flex snap-x snap-mandatory items-start overflow-x-auto overflow-y-hidden overscroll-x-contain '
             + (bleed ? '-mx-3 gap-3 px-3 lg:-mx-8 lg:gap-8 lg:px-8' : 'gap-3 lg:gap-4')}>
        {order.map((idx, k) => {
          const s = slides[idx]
          const ghost = loop && (k === 0 || k === order.length - 1)
          return (
            <div key={ghost ? `salinan-${s.id}-${k}` : s.id} ref={(e) => { slideEls.current[k] = e }}
                 role="group" aria-roledescription="slide"
                 aria-label={`${idx + 1} dari ${n}: ${s.label}`}
                 aria-hidden={ghost || undefined} inert={ghost || undefined}
                 className="stack-fade w-full shrink-0 snap-center px-0.5 pb-3 [&>*]:!mt-0">
              <InStack.Provider value>{s.node}</InStack.Provider>
            </div>
          )
        })}
      </div>
      <div className="flex items-center justify-center">
        {slides.map((s, k) => (
          <button key={s.id} type="button" onClick={() => go(k)}
                  aria-label={`Tampilkan ${s.label}`} aria-current={k === at || undefined}
                  className="group grid h-9 min-w-9 cursor-pointer place-items-center">
            <span aria-hidden="true"
                  className={'block h-1.5 rounded-full transition-all '
                    + (k === at ? 'w-5 bg-brand-500' : 'w-1.5 bg-muted/40 group-hover:bg-muted/60')} />
          </button>
        ))}
      </div>
    </div>
  )
}
