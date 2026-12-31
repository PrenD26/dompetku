import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { jellyGeser, diTepi } from '../../lib/view/jelly'
import { haptik } from '../../lib/view/ketuk'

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
  const pillRef = useRef(null)
  const prevValue = useRef(value)
  const [pill, setPill] = useState(null)
  const [siap, setSiap] = useState(false)
  /* Tab paling kiri/kanan: pil tidak boleh menembus jalur (lihat `diTepi` di jelly.js). */
  const idx = items.findIndex((it) => it.key === value)
  /* Setiap pilihan berganti, pil penanda memantul kenyal (efek jelly) sambil meluncur.
     Dipasang lewat layout effect, bukan di `onChange`, supaya tetap jalan saat pilihan
     diganti dari luar (mis. tombol panah atau urungkan) dan mulai di frame yang sama dengan
     transisi gesernya. Pilihan pertama tidak dianimasikan. */
  useLayoutEffect(() => {
    if (prevValue.current === value) return
    const dari = items.findIndex((it) => it.key === prevValue.current)
    prevValue.current = value
    jellyGeser(pillRef.current, {
      dir: dari < 0 || idx >= dari ? 1 : -1,
      tepi: diTepi(idx, items.length),
    })
  }, [value, idx, items])

  const measure = useCallback(() => {
    const box = boxRef.current
    if (!box) return
    const active = box.querySelector('[data-seg-item][aria-current="true"], [data-seg-item][aria-selected="true"], [data-seg-item][aria-pressed="true"]')
    if (!active) { setPill(null); return }
    /* offset*, bukan getBoundingClientRect: saat sheet masih membesar, rect ikut terskala. */
    setPill({ x: active.offsetLeft, w: active.offsetWidth, h: active.offsetHeight })
  }, [])

  /* Pil diukur ulang sebelum dilukis setiap kali nilai berubah. Lebar juga
     bergantung pada ukuran font responsif item (11 px < 360 px, 12 px di atas),
     jadi perubahan breakpoint tidak boleh menyisakan pil dengan lebar lama —
     itu sebabnya ResizeObserver mengamati container DAN tombol aktif. */

  /* useLayoutEffect: pil sudah di posisi benar sebelum frame pertama dilukis. */
  useLayoutEffect(() => { measure() }, [measure, value, items])

  /* Transisi baru dinyalakan setelah frame pertama selesai. Tanpa jeda ini,
     pil yang baru terukur bisa meluncur dari pojok kiri atas wadahnya. */
  useEffect(() => {
    if (!pill || siap) return undefined
    const id = requestAnimationFrame(() => setSiap(true))
    return () => cancelAnimationFrame(id)
  }, [pill, siap])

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
      {pill && (
        <span ref={pillRef} aria-hidden="true" className="dock-indicator dock-indicator-seg left-0"
              style={{
                width: pill.w, height: pill.h,
                transform: `translate3d(${pill.x}px, 0, 0)`,
                opacity: 1,
                ...(siap ? null : { transition: 'none' }),
              }} />
      )}
      {items.map((it) => {
        const on = value === it.key
        const aria = role === 'tablist'
          ? { role: 'tab', 'aria-selected': on }
          : { 'aria-pressed': on }
        return (
          <button key={it.key} type="button" data-seg-item data-seg={it.key}
                  onClick={() => { haptik(); onChange(it.key) }}
                  {...aria}
                  aria-current={on ? 'true' : undefined}
                  className={'relative z-10 cursor-pointer overflow-hidden text-ellipsis whitespace-nowrap rounded-full pb-[9px] pt-[7px] text-center font-bold transition-colors ' + slot + ' '
                    + (on ? 'text-brand-600' : 'text-muted') + ' ' + itemClass}>
            {it.label}
          </button>
        )
      })}
    </div>
  )
}
