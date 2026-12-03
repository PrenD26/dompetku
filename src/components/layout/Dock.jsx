import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from '../ui/Icon'
import { NAV_ITEMS } from './items'

/* Dock melayang untuk HP: kapsul kaca beku berisi empat tab, dengan tombol
   Catat berupa lingkaran terpisah di kanannya (pola iOS/One UI terbaru).
   Warna dari token --dock-* / --dock-glass-* di src/styles/index.css. Blur ada di
   `.dock-glass::before`, JANGAN dipindah ke elemen <nav> ini: pil indikator
   bergerak di dalamnya (lihat blok "Kaca beku" di index.css dan docs/tema.md).
   Kontrak prop sengaja sama dengan BottomNav lama: { tab, onTab, onAdd }. */
export default function Dock({ tab, onTab, onAdd }) {
  const navRef = useRef(null)
  const [pill, setPill] = useState(null)

  /* Pil indikator diukur dari tombol aktif, bukan dihitung dari indeks, supaya
     tetap pas kalau padding/jumlah item berubah. Yang dianimasikan hanya
     transform (+ width) pada satu elemen absolut, jadi tidak ada layout halaman.
     Lebarnya mengikuti isi: selebar label + 20 px, minimal slot - 6, dan boleh
     melewati slot sampai 2 px per sisi. Tanpa kelonggaran itu label panjang
     ("Ringkasan") hanya punya 4,5 px ruang di layar 360 px — dan karena tepi pil
     melengkung masuk di baris dasar huruf, ujung bawah "R"/"n" terlihat keluar
     dari pil. 3 px per sisi sempat dicoba: di 320 px pil "Bersama" menempel
     lingkaran Catat (−0,06 px), jadi 2 px dipakai. Masih di dalam padding dock,
     jadi pil tidak menyentuh tepi dock. */
  const measure = useCallback(() => {
    const nav = navRef.current
    if (!nav) return
    const active = nav.querySelector('[data-nav-item][aria-current="page"]')
    if (!active) { setPill(null); return }
    const nb = nav.getBoundingClientRect()
    const ab = active.getBoundingClientRect()
    const label = active.querySelector('span')
    const lw = label ? label.getBoundingClientRect().width : 0
    const w = Math.min(ab.width + 4, Math.max(lw + 28, ab.width - 6))
    /* clientLeft = lebar border dock; koordinat pil dihitung dari padding box
       (titik nol elemen absolut), jadi border ikut dibuang supaya pil tetap di
       tengah tombolnya. */
    setPill({ x: ab.left - nb.left - nav.clientLeft + (ab.width - w) / 2, w })
  }, [])

  /* useLayoutEffect: pengukuran selesai sebelum frame pertama dilukis, jadi pil
     tidak pernah terlihat meluncur dari kiri saat aplikasi dibuka. */
  useLayoutEffect(() => { measure() }, [measure, tab])

  useEffect(() => {
    const nav = navRef.current
    if (!nav || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(nav)
    /* Menyeberangi breakpoint lg (dock disembunyikan) bisa tidak memicu
       ResizeObserver tepat waktu; ukur ulang saat ukuran jendela berubah. */
    window.addEventListener('resize', measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [measure])

  const Tab = ([key, label, icon]) => (
    <button key={key} type="button" data-nav-item onClick={() => onTab(key)}
            aria-current={tab === key ? 'page' : undefined}
            className={'relative z-10 flex cursor-pointer flex-1 flex-col items-center justify-center gap-[3px] text-[10px] font-semibold leading-none min-[360px]:text-[11px] '
              + (tab === key ? 'font-bold text-brand-600' : 'text-muted')}>
      <Icon name={icon} size={22} />
      <span>{label}</span>
    </button>
  )

  return (
    /* Pembungkus tetap selebar layar supaya scrim bisa rata tepi; ketukan tetap
       lewat karena pembungkusnya pointer-events-none dan nav-nya auto.
       Di bawah 360 px margin, jarak, dan lingkaran Catat dikecilkan: empat tab
       + Catat harus tetap memberi label terpanjang ("Ringkasan") slot yang
       cukup. Uji di 320 px. */
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 lg:hidden">
      <div aria-hidden="true" className="dock-scrim absolute inset-x-0 bottom-0" />
      <div className="relative mx-2.5 mb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center gap-2 min-[360px]:mx-3 min-[360px]:gap-2.5">
        <nav ref={navRef} aria-label="Menu utama"
             className="dock dock-glass pointer-events-auto relative flex h-16 min-w-0 flex-1 items-stretch px-1.5 min-[360px]:px-2">
          <span aria-hidden="true" className="dock-indicator left-0 top-1/2"
                style={pill
                  ? { width: pill.w, transform: `translate3d(${pill.x}px, -50%, 0)`, opacity: 1 }
                  : { width: 0, opacity: 0 }} />
          {NAV_ITEMS.map(Tab)}
        </nav>
        {/* Catat: lingkaran terpisah, sejajar dengan tinggi dock. Balikan sentuh
            tidak perlu ditambahkan di sini: `button:active` global di index.css
            sudah mengecilkan tombolnya (scale .97). */}
        <button type="button" onClick={onAdd} aria-label="Catat transaksi"
                className="pointer-events-auto grid h-14 w-14 shrink-0 cursor-pointer place-items-center rounded-full bg-brand-500 text-white pop-shadow min-[360px]:h-16 min-[360px]:w-16">
          <Icon name="plus" size={28} />
        </button>
      </div>
    </div>
  )
}
