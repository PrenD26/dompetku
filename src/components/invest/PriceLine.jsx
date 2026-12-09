import { useRef } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { pickIndex } from '../../lib/pasar/chart'
import { DRAW } from '../../lib/view/motion'
import { useGerak } from '../../lib/view/smooth'

/* Potongan tampilan grafik harga yang dipakai kartu emas dan saham.

   Garis dibuat tangan dengan SVG, tanpa library grafik: satu polyline + satu
   area gradien. Semua grafik memakai lebar viewBox yang sama (320) lalu
   direntangkan `preserveAspectRatio="none"`, jadi jumlah titik tidak mengubah
   tinggi kartu. `vectorEffect` menjaga ketebalan garis tetap saat direntangkan.

   Grafiknya bisa di-scrub: ketuk atau geser horizontal untuk membaca satu titik
   (nilai + tanggalnya ditampilkan pemanggil lewat `pick`). `touch-action: pan-y`
   membuat geser vertikal tetap men-scroll halaman; hanya gerakan horizontal
   yang ditangkap. Saat grafiknya interaktif, `data-no-swipe` mencegah gestur
   geser tab/panel ikut menangkap seretannya. Titik penanda digambar sebagai
   elemen HTML, bukan `<circle>`, supaya tetap bulat meski SVG-nya direntangkan. */

const W = 320
const H = 104

/* Rentang bulan yang tersedia di kedua kartu. `12` berarti "1 tahun" = semua
   baris yang dikirim sumber. */
export const RANGES = [[1, '1B'], [3, '3B'], [6, '6B'], [12, '1T']]

/* Pil terpilih memakai `.pill-on` (src/styles/index.css), bukan `text-white`: di tema
   gelap `--ink` terang, jadi putih-di-atas-putih membuat label 1B/3B dan kode
   saham tak terbaca. `.pill-on` memasangkan `--ink` dengan `--surface`. */
export const pill = (on) =>
  'min-h-8 cursor-pointer rounded-full px-2.5 text-[11px] font-bold transition-colors '
  + (on ? 'pill-on' : 'bg-[var(--chip)] text-muted')

export const signed = (n, format) => (n > 0 ? '+ ' : n < 0 ? '- ' : '') + format(Math.round(Math.abs(n)))

export const pctText = (n) => `${Math.abs(n).toFixed(1).replace('.', ',')}%`

/* Saring baris ke N bulan terakhir. Kalau hasilnya kurang dari dua titik
   (mis. saham baru IPO), pakai 30 titik terakhir supaya garis tetap tergambar. */
export function sliceRows(rows, months) {
  if (!rows.length) return rows
  if (months >= 12) return rows
  const cut = new Date()
  cut.setMonth(cut.getMonth() - months)
  const from = cut.toLocaleDateString('en-CA')
  const out = rows.filter((r) => r.day >= from)
  return out.length >= 2 ? out : rows.slice(-30)
}

export default function PriceLine({
  values = [], gradientId, className = '', label, pick = null, onPick,
  dashedBefore = null, ariaLabel, height = H,
}) {
  const box = useRef(null)
  const dragging = useRef(false)
  const osReduce = useReducedMotion()
  const level = useGerak()
  const noDraw = osReduce || level !== 'penuh'
  const n = values.length
  if (n < 2) return null

  /* `height` hanya untuk pemakai yang butuh garis lebih pendek (hero Investasi,
     56 px). Skala vertikal dihitung dari tinggi yang sama dengan tinggi CSS,
     jadi titik penanda tetap menempel di garis, bukan meleset. */
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const yOf = (v) => (max === min ? height / 2 : height - 12 - ((v - min) / span) * (height - 24))
  const points = values.map((v, i) => {
    const x = (i / (n - 1)) * W
    return `${x.toFixed(1)},${yOf(v).toFixed(1)}`
  })
  const pts = points.join(' ')

  /* `dashedBefore` = indeks titik pertama yang datanya nyata. Titik sebelumnya
     (perkiraan) digambar putus-putus, sisanya garis penuh. Kalau semua titik
     perkiraan, seluruh garis putus-putus; kalau semuanya nyata, tidak ada
     garis putus-putus sama sekali. */
  const split = Number.isInteger(dashedBefore) ? Math.min(Math.max(dashedBefore, 0), n - 1) : null
  const dashedPts = split != null && split > 0 ? points.slice(0, split + 1).join(' ') : null
  const solidPts = split == null ? pts : split < n - 1 ? points.slice(split).join(' ') : null

  const interactive = typeof onPick === 'function'
  const active = interactive && pick != null && pick >= 0 && pick < n ? pick : null
  const dotX = active != null ? (active / (n - 1)) * 100 : 0
  const dotY = active != null ? yOf(values[active]) : 0
  const guideX = active != null ? (active / (n - 1)) * W : 0

  const indexAt = (clientX) => {
    const rect = box.current?.getBoundingClientRect()
    return rect ? pickIndex(clientX - rect.left, rect.width, n) : null
  }
  const choose = (e) => {
    const i = indexAt(e.clientX)
    if (i != null) onPick(i)
  }
  const onDown = (e) => {
    if (!interactive) return
    dragging.current = true
    /* Mouse tidak punya implicit capture seperti sentuhan; tanpa ini geseran
       yang keluar dari kotak grafik berhenti di tengah jalan. */
    if (e.pointerType === 'mouse') e.currentTarget.setPointerCapture?.(e.pointerId)
    choose(e)
  }
  const onMove = (e) => {
    if (interactive && dragging.current) choose(e)
  }
  const stop = () => { dragging.current = false }

  /* Panah kiri/kanan memindah satu hari; Home/End ke ujung rentang. */
  const onKeyDown = (e) => {
    if (!interactive) return
    const last = n - 1
    const from = pick == null ? last : pick
    let next = null
    if (e.key === 'ArrowLeft') next = Math.max(0, from - 1)
    else if (e.key === 'ArrowRight') next = Math.min(last, from + 1)
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = last
    if (next == null) return
    e.preventDefault()
    onPick(next)
  }

  return (
    <div ref={box} role={interactive ? 'group' : undefined}
         tabIndex={interactive ? 0 : undefined}
         data-scrub={interactive ? '' : undefined}
         data-no-swipe={interactive ? '' : undefined}
         aria-label={interactive ? (ariaLabel || 'Grafik nilai per tanggal. Geser atau ketuk untuk membaca satu titik.') : undefined}
         onPointerDown={onDown} onPointerMove={onMove} onPointerUp={stop}
         onPointerCancel={stop} onPointerLeave={stop} onKeyDown={onKeyDown}
         className={'relative select-none ' + (interactive ? 'cursor-crosshair touch-pan-y ' : '') + className}>
      <svg viewBox={`0 0 ${W} ${height}`} className="block w-full" style={{ height }}
           preserveAspectRatio="none" role="img" aria-label={label}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--a400)', stopOpacity: 0.26 }} />
            <stop offset="1" style={{ stopColor: 'var(--a400)', stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        <motion.polygon points={`0,${height} ${pts} ${W},${height}`} fill={`url(#${gradientId})`}
                        initial={noDraw ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={DRAW} />
        {dashedPts && (
          <motion.polyline points={dashedPts} fill="none" style={{ stroke: 'var(--a400)' }} strokeWidth="2.2"
                    strokeLinejoin="round" strokeLinecap="round" strokeDasharray="5 4"
                    vectorEffect="non-scaling-stroke"
                    initial={noDraw ? false : { opacity: 0 }} animate={{ opacity: 0.5 }} transition={DRAW} />
        )}
        {solidPts && (
          <motion.polyline points={solidPts} fill="none" style={{ stroke: 'var(--a400)' }} strokeWidth="2.2"
                    strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"
                    initial={noDraw ? false : { pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 0.9 }} transition={DRAW} />
        )}
        {active != null && (
          <line x1={guideX} y1="4" x2={guideX} y2={height - 4} stroke="var(--a400)" strokeWidth="1"
                strokeDasharray="3 3" vectorEffect="non-scaling-stroke" opacity=".55" />
        )}
      </svg>
      {active != null && (
        <span aria-hidden="true"
              className="pointer-events-none absolute h-[10px] w-[10px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--surface)] bg-[var(--a400)] shadow-[0_1px_4px_rgba(15,23,42,.35)]"
              style={{ left: `${dotX}%`, top: `${dotY}px` }} />
      )}
    </div>
  )
}
