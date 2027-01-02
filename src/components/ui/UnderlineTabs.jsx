import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

/* Tab teks dengan garis di bawah tab aktif (gaya tab One UI). Tidak ada pil yang bergeser,
   jadi aman ditempel (`sticky`) lewat `className`.
   Garis aktif adalah SATU elemen absolut di dalam tablist yang diukur dari tombol aktif lalu
   digeser lewat transform/width — hanya sumbu X yang berubah. `layoutId` Motion dulu juga
   menganimasikan sumbu Y saat tinggi/posisi tab bergeser setelah panel layar penuh ditutup,
   sehingga garis terlihat jatuh dari atas. Saat gerak dikurangi (data-gerak="mati" atau
   prefers-reduced-motion) perpindahannya langsung, sama seperti pergantian warna.
   Prop: items [{ key, label, count? }], value, onChange(key), label (nama grup untuk pembaca layar). */
export default function UnderlineTabs({ items, value, onChange, label, className = '' }) {
  const boxRef = useRef(null)
  const [line, setLine] = useState(null)

  const measure = useCallback(() => {
    const box = boxRef.current
    if (!box) return
    const active = box.querySelector('[data-tab-item][aria-selected="true"]')
    if (!active) { setLine(null); return }
    const nb = { left: -box.clientLeft }
    const ab = { left: active.offsetLeft, width: active.offsetWidth, height: active.offsetHeight }
    const x = ab.left - nb.left - box.clientLeft
    const w = ab.width
    setLine((prev) => (prev && prev.x === x && prev.w === w ? prev : { x, w }))
  }, [])

  /* Diukur sebelum dilukis setiap kali tab aktif berubah atau ukuran label berubah. */
  useLayoutEffect(() => { measure() }, [measure, value, items])

  useEffect(() => {
    const box = boxRef.current
    if (!box || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(box)
    for (const b of box.querySelectorAll('[data-tab-item]')) ro.observe(b)
    window.addEventListener('resize', measure)
    /* Font web bisa selesai dimuat setelah render pertama; lebarnya berubah tanpa mengubah
       ukuran container, jadi ResizeObserver tidak menangkapnya. */
    if (typeof document !== 'undefined' && document.fonts?.ready) document.fonts.ready.then(measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [measure, items])

  return (
    <div ref={boxRef} role="tablist" aria-label={label}
         className={'relative flex gap-7 border-b border-line bg-[var(--base)] px-2 ' + className}>
      {line && (
        <span aria-hidden="true" className="tab-indicator absolute -bottom-px left-0 h-[3px] rounded-t-full bg-brand-500"
              style={{ width: line.w, transform: `translate3d(${line.x}px, 0, 0)` }} />
      )}
      {items.map((it) => {
        const on = it.key === value
        return (
          <button key={it.key} type="button" role="tab" aria-selected={on} data-tab-item={it.key}
                  onClick={() => onChange(it.key)}
                  className={'relative cursor-pointer py-3 text-[14.5px] font-bold ' + (on ? 'text-ink' : 'text-muted')}>
            {it.label}
            {it.count > 0 && (
              <span className="ml-1.5 inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[var(--chip)] px-1 align-middle text-[11px] font-extrabold leading-none tabular-nums text-brand-600">{it.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
