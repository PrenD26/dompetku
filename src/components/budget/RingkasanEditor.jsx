import { useEffect, useRef, useState } from 'react'
import { btn, btn2 } from '../../lib/view/ui'
import { WIDGETS } from '../../lib/finance/ringkasan'
import { Switch } from '../ui/Controls'
import Icon from '../ui/Icon'
import { EYEBROW } from '../ui/PanelParts'

/* Potongan antarmuka mode "Atur tampilan" (gaya One UI). Murni tampilan: semua
   keputusan (urutan, ukuran, tumpukan) ada di lib/ringkasan.js, dan state-nya di
   Dashboard. Komponen ini hanya menggambar dan memanggil callback.

   Urutan: seret pegangan (pointer events; `touch-action: none` hanya di pegangan,
   jadi halaman tetap bisa digulir). Tanpa gestur: pegangan juga bisa difokus dan
   digeser dengan panah atas/bawah (pembaca layar, keyboard, tangan satu).
   Sembunyikan: sakelar. Ukuran: segmented per kartu. */

/* Pintu masuk, di bawah kartu "Hari ini". Berupa baris teks kecil (bukan tombol
   besar) supaya tidak menambah tinggi Ringkasan secara berarti. */
export function EditEntry({ onClick }) {
  return (
    <div className="mt-2 flex justify-end">
      <button type="button" onClick={onClick}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl px-2 text-[12.5px] font-bold text-brand-600">
        <Icon name="sliders" size={14} />Atur tampilan
      </button>
    </div>
  )
}

/* Bilah judul mode atur. Sengaja TIDAK menempel (sticky): bilah yang ikut
   menggulir menutupi kartu di bawahnya, padahal justru kartu itu yang sedang
   diurutkan. Dashboard menaruhnya paling atas halaman. Perubahan tersimpan
   otomatis tiap kali diubah; "Simpan" hanya menutup mode atur. */
export function EditBar({ onDone }) {
  return (
    <section aria-label="Atur tampilan" className="mt-5 rounded-card border border-line bg-white p-3">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="m-0 text-[17px] font-extrabold">Atur tampilan</h2>
          <p className="m-0 mt-0.5 text-[12px] leading-snug text-muted">Seret pegangan untuk mengurutkan. Matikan sakelar untuk menyembunyikan kartu.</p>
        </div>
        <button type="button" className={btn + ' shrink-0 !px-4'} onClick={onDone}>
          <Icon name="check" size={16} />Simpan
        </button>
      </div>
    </section>
  )
}

const GAP = 8 // = gap-2 di daftar; dipakai menghitung geseran baris saat seret
/* Gulir otomatis saat menyeret: halaman tidak ikut bergerak sendiri, jadi dulu
   baris hanya bisa dibawa sejauh layar yang terlihat dan pengguna tidak tahu
   posisi barisnya di daftar. Mendekati tepi atas/bawah layar, halaman
   menggulir makin cepat. Tepi bawah dibuat lebih jauh karena dock menutupinya. */
const EDGE = 96
const EDGE_TOP = 120
const EDGE_BOTTOM = 150
const MAX_STEP = 18

/* Daftar baris kartu yang bisa diurutkan. `items`: [{ id, size }] berurutan. */
export function EditList({ items, onMoveTo, onMove, onSize, onHide }) {
  const rowRefs = useRef({})
  const gesture = useRef(null)
  const [drag, setDrag] = useState(null) // { id, from, to, dy, h }
  const raf = useRef(0)

  /* Posisi dihitung dalam koordinat DOKUMEN (rect + scrollY saat mulai), bukan
     koordinat layar, supaya tetap benar setelah halaman menggulir. `dy` =
     gerak jari + jarak gulir sejak mulai, jadi baris tetap menempel di jari. */
  const measure = () => {
    const g = gesture.current
    if (!g) return
    const dy = (g.y - g.y0) + (window.scrollY - g.s0)
    const r = g.rects[g.from]
    const mid = r.top + r.height / 2 + dy
    let to = g.from
    if (mid < g.rects[0].top) to = 0
    else if (mid >= g.rects[g.rects.length - 1].bottom) to = g.rects.length - 1
    else g.rects.forEach((q, k) => { if (mid >= q.top && mid < q.bottom) to = k })
    g.to = to
    setDrag((d) => (d && (d.to !== to || d.dy !== dy) ? { ...d, to, dy } : d))
  }

  /* Satu putaran per bingkai selama menyeret. Jari yang diam di dekat tepi
     tidak mengirim pointermove, jadi gulirnya harus berjalan dari sini. */
  const tick = () => {
    const g = gesture.current
    if (!g) return
    const bottom = window.innerHeight - EDGE_BOTTOM
    let v = 0
    if (g.y < EDGE_TOP) v = -Math.min(1, (EDGE_TOP - g.y) / EDGE) * MAX_STEP
    else if (g.y > bottom) v = Math.min(1, (g.y - bottom) / EDGE) * MAX_STEP
    if (v) {
      const before = window.scrollY
      window.scrollBy({ top: v, behavior: 'instant' })
      if (window.scrollY !== before) measure()
    }
    raf.current = requestAnimationFrame(tick)
  }

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const begin = (e, id, from) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const sy = window.scrollY
    const rects = items.map((it) => {
      const r = rowRefs.current[it.id]?.getBoundingClientRect()
      return r && { top: r.top + sy, bottom: r.bottom + sy, height: r.height }
    })
    if (rects.some((r) => !r)) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    gesture.current = { id, from, to: from, y0: e.clientY, y: e.clientY, s0: sy, rects }
    setDrag({ id, from, to: from, dy: 0, h: rects[from].height + GAP })
    cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(tick)
  }

  const track = (e) => {
    const g = gesture.current
    if (!g) return
    g.y = e.clientY
    measure()
  }

  const finish = (commit) => {
    const g = gesture.current
    gesture.current = null
    cancelAnimationFrame(raf.current)
    setDrag(null)
    if (commit && g && g.to !== g.from) onMoveTo(g.id, g.to)
  }

  const onKey = (e, id) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      onMove(id, e.key === 'ArrowUp' ? -1 : 1)
    }
  }

  const shift = (k) => {
    if (!drag) return 0
    if (k === drag.from) return drag.dy
    if (drag.from < drag.to && k > drag.from && k <= drag.to) return -drag.h
    if (drag.from > drag.to && k >= drag.to && k < drag.from) return drag.h
    return 0
  }

  return (
    <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
      {items.map((it, k) => {
        const meta = WIDGETS[it.id]
        const sizes = meta.sizes
        const lifted = drag?.id === it.id
        const dy = shift(k)
        return (
          <li key={it.id} ref={(el) => { rowRefs.current[it.id] = el }}
              style={{ transform: lifted ? `translate3d(0,${dy}px,0) scale(1.02)` : dy ? `translate3d(0,${dy}px,0)` : undefined }}
              className={'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card border bg-white px-4 py-3 '
                + (lifted ? 'relative z-10 border-brand-400 shadow-xl ring-2 ring-brand-400' : 'border-line' + (drag ? ' transition-transform duration-200' : ''))}>
            <button type="button"
                    aria-label={`Pindahkan ${meta.label}. Seret, atau pakai tombol panah atas dan bawah`}
                    onPointerDown={(e) => begin(e, it.id, k)} onPointerMove={track}
                    onPointerUp={() => finish(true)} onPointerCancel={() => finish(false)}
                    onKeyDown={(e) => onKey(e, it.id)}
                    className={'grid h-11 w-6 shrink-0 touch-none place-items-center text-muted '
                      + (lifted ? 'cursor-grabbing' : 'cursor-grab')}>
              <span aria-hidden="true" className="block h-[27px] w-[18px] opacity-70"
                    style={{ backgroundImage: 'radial-gradient(circle, currentColor 1.7px, transparent 2px)', backgroundSize: '9px 9px' }} />
            </button>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-semibold">{meta.label}</div>
              <div className="truncate text-[12px] text-muted">{meta.desc}</div>
            </div>
            <Switch checked onChange={() => onHide(it.id)} label={`Tampilkan ${meta.label}`} />
            {sizes && (
              <div className="w-full pl-9">
                <div role="radiogroup" aria-label={`Ukuran ${meta.label}`}
                     className="inline-flex gap-0.5 rounded-2xl bg-[var(--chip2)] p-0.5">
                  {sizes.map(([v, text]) => {
                    const on = (it.size ?? meta.def) === v
                    return (
                      <button key={v} type="button" role="radio" aria-checked={on} onClick={() => onSize(it.id, v)}
                              className={'min-h-10 cursor-pointer rounded-xl px-3 text-[12px] font-bold '
                                + (on ? 'bg-white text-brand-600 shadow-sm' : 'text-muted')}>
                        {text}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/* Sakelar tumpukan, di bawah daftar. */
export function EditStack({ stack, stackReady, onStack }) {
  return (
    <section className="mt-4 flex items-center gap-3 rounded-card border border-line bg-white p-4">
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-semibold">Tumpuk kartu</div>
        <div className="text-[12px] leading-snug text-muted">
          Siklus ini, Hutang, dan Tujuan jadi satu kartu yang digeser.
          {stack && !stackReady && ' Butuh minimal dua kartu yang terlihat.'}
        </div>
      </div>
      <Switch checked={stack} onChange={onStack} label="Tumpuk Siklus ini, Hutang, dan Tujuan" />
    </section>
  )
}

/* Kartu yang disembunyikan tetap bisa dikembalikan dari sini. */
export function HiddenTray({ ids, onShow }) {
  if (ids.length === 0) return null
  return (
    <section aria-label="Kartu yang disembunyikan" className="mt-4 rounded-card border border-dashed border-line p-3">
      <h2 className={'m-0 ' + EYEBROW}>Disembunyikan</h2>
      {ids.map((id) => (
        <div key={id} className="flex items-center gap-2 border-t border-line first:mt-1 first:border-t-0">
          <span className="min-w-0 flex-1 truncate py-2 text-[13px] font-semibold">{WIDGETS[id].label}</span>
          <button type="button" onClick={() => onShow(id)} aria-label={`Tampilkan ${WIDGETS[id].label}`}
                  className={btn2 + ' !min-h-11 !px-3 !py-1.5 !text-[12.5px]'}>
            <Icon name="eye" size={14} />Tampilkan
          </button>
        </div>
      ))}
    </section>
  )
}

export function EditReset({ canReset, onReset }) {
  return (
    <div className="mt-3 flex justify-center">
      <button type="button" disabled={!canReset} onClick={onReset}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-xl px-3 text-[12.5px] font-bold text-muted disabled:cursor-default disabled:opacity-40">
        Atur ulang ke bawaan
      </button>
    </div>
  )
}
