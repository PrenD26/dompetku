import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { haptic } from '../../lib/view/haptic'

/* Segmen pilihan bergaya dock: pil aktif adalah SATU elemen absolut yang
   diukur dari tombol aktif (bukan latar per tombol), lalu digeser dengan
   transform — mekanisme yang sama dengan Dock.jsx, jadi tidak memicu layout.

   Beda satu hal dengan Dock: lebar pil = lebar tombol apa adanya. Rumus dock
   `min(slot+4, max(label+20, slot-6))` ada karena label dock lebih pendek dari
   slotnya; di sini label mengisi slot, jadi kelonggaran itu justru membuat pil
   melewati batas tombol.

   Prop:
   - items: [{ key, label }]
   - value, onChange(key)
   - role: 'group' (aria-pressed) | 'tablist' (aria-selected)
   - itemClass: kelas tambahan per tombol (mis. truncate + font responsif)
   - fill: true = tombol membagi slot rata (default). false = lebar mengikuti
     isi label, disebar `justify-between`. Dipakai saat label panjang dan
     ruangnya sempit (jenis transaksi di Riwayat): kalau tetap dibagi rata,
     "Investasi" terpotong walau fontnya dikecilkan. */
export default function SegTabs({ items, value, onChange, role = 'group', label, className = '', itemClass = 'text-[13px]', fill = true }) {
  const boxRef = useRef(null)
  const [pill, setPill] = useState(null)

  const measure = useCallback(() => {
    const box = boxRef.current
    if (!box) return
    const active = box.querySelector('[data-seg-item][aria-current="true"], [data-seg-item][aria-selected="true"], [data-seg-item][aria-pressed="true"]')
    if (!active) { setPill(null); return }
    const nb = box.getBoundingClientRect()
    const ab = active.getBoundingClientRect()
    /* clientLeft = lebar border; koordinat pil dihitung dari padding box. */
    setPill({ x: ab.left - nb.left - box.clientLeft, w: ab.width, h: ab.height })
  }, [])

  /* Pil diukur ulang sebelum dilukis setiap kali nilai berubah. Lebar juga
     bergantung pada ukuran font responsif item (11 px < 360 px, 12 px di atas),
     jadi perubahan breakpoint tidak boleh menyisakan pil dengan lebar lama —
     itu sebabnya ResizeObserver mengamati container DAN tombol aktif. */

  /* useLayoutEffect: pil sudah di posisi benar sebelum frame pertama dilukis. */
  useLayoutEffect(() => { measure() }, [measure, value, items])

  useEffect(() => {
    const box = boxRef.current
    if (!box || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(box)
    for (const b of box.querySelectorAll('[data-seg-item]')) ro.observe(b)
    window.addEventListener('resize', measure)
    /* Font web bisa selesai dimuat setelah render pertama; lebarnya berubah
       tanpa mengubah ukuran container, jadi ResizeObserver tidak menangkapnya. */
    if (typeof document !== 'undefined' && document.fonts?.ready) document.fonts.ready.then(measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [measure, items])

  /* Padding & pelebaran tombol ikut mode: `fill` membagi slot rata, `!fill`
     memakai lebar isi supaya label terpanjang tidak terpotong. */
  const slot = fill
    ? 'min-w-0 flex-1 px-0.5 min-[360px]:px-1'
    : 'shrink-0 px-[3px] min-[360px]:px-1.5'

  return (
    <div ref={boxRef} role={role} aria-label={label}
         className={'dock-seg relative flex p-1 ' + (fill ? '' : 'justify-between ') + className}>
      <span aria-hidden="true" className="dock-indicator dock-indicator-seg left-0"
            style={pill
              ? { width: pill.w, height: pill.h, transform: `translate3d(${pill.x}px, 0, 0)`, opacity: 1 }
              : { width: 0, opacity: 0 }} />
      {items.map((it) => {
        const on = value === it.key
        const aria = role === 'tablist'
          ? { role: 'tab', 'aria-selected': on }
          : { 'aria-pressed': on }
        return (
          <button key={it.key} type="button" data-seg-item onClick={() => { if (!on) haptic('select'); onChange(it.key) }}
                  {...aria}
                  aria-current={on ? 'true' : undefined}
                  className={'relative z-10 cursor-pointer overflow-hidden text-ellipsis whitespace-nowrap rounded-full py-2 text-center font-bold ' + slot + ' '
                    + (on ? 'text-brand-600' : 'text-muted') + ' ' + itemClass}>
            {it.label}
          </button>
        )
      })}
    </div>
  )
}
