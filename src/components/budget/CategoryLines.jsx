import { useRef } from 'react'

/* Grafik multi-garis per kategori (tab Analisis di Riwayat). Satu garis per
   kategori; 5 gaya (warna + pola garis) supaya garis tetap terbedakan tanpa
   bergantung pada warna saja. `focus` menebalkan satu garis dan menipiskan
   sisanya. Bulan terpilih (`pick`) ditandai kolom tipis dan titik di tiap
   garis; menggeser atau mengetuk grafik memanggil `onPick(indeks)`.
   Gestur dipakai bersama pola PriceLine: `touch-pan-y` + `data-no-swipe`
   supaya geseran horizontal di grafik tidak memindah menu. */
export const LINE_STYLES = [
  { color: '#3A6BC8', dash: null },
  { color: '#C2571A', dash: '6 4' },
  { color: '#7B61C9', dash: null },
  { color: '#1B6A72', dash: '2 3' },
  { color: '#8A6A00', dash: '8 3 2 3' },
]
export const LINE_REST = { color: '#6B7794', dash: '1 4' }

const W = 340
const H = 180
const PL = 34 // ruang label sumbu kiri
const PR = 14
const TOP = 14
const BASE = 150

/* Batas atas sumbu yang "bulat": 1, 2, 2,5, 5 × 10^k. */
function niceMax(v) {
  const p = 10 ** Math.floor(Math.log10(v))
  const f = v / p
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p
}

export default function CategoryLines({ months, series, focus = null, pick = null, onPick, fmtMonth, fmtAxis, ariaLabel }) {
  const box = useRef(null)
  const dragging = useRef(false)
  const n = months.length
  const top = niceMax(Math.max(1, ...series.flatMap((s) => s.values)))
  const x = (i) => (n === 1 ? (PL + W - PR) / 2 : PL + (i / (n - 1)) * (W - PL - PR))
  const y = (v) => BASE - (v / top) * (BASE - TOP - 6)
  const step = Math.max(1, Math.ceil(n / 6))
  const colW = n === 1 ? 34 : Math.min(34, (W - PL - PR) / (n - 1))
  const active = pick != null && pick >= 0 && pick < n ? pick : null

  const indexAt = (clientX) => {
    const rect = box.current?.getBoundingClientRect()
    if (!rect || n === 1) return 0
    const vx = ((clientX - rect.left) / rect.width) * W
    return Math.max(0, Math.min(n - 1, Math.round(((vx - PL) / (W - PL - PR)) * (n - 1))))
  }
  const choose = (e) => onPick(indexAt(e.clientX))
  const onDown = (e) => {
    dragging.current = true
    if (e.pointerType === 'mouse') e.currentTarget.setPointerCapture?.(e.pointerId)
    choose(e)
  }
  const onMove = (e) => { if (dragging.current) choose(e) }
  const stop = () => { dragging.current = false }
  const onKeyDown = (e) => {
    const from = active ?? n - 1
    let next = null
    if (e.key === 'ArrowLeft') next = Math.max(0, from - 1)
    else if (e.key === 'ArrowRight') next = Math.min(n - 1, from + 1)
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = n - 1
    if (next == null) return
    e.preventDefault()
    onPick(next)
  }

  const pts = (s) => s.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const dim = focus != null
  const ordered = [...series].sort((a, b) => (a.key === focus) - (b.key === focus))

  return (
    <div ref={box} role="group" tabIndex={0} data-scrub="" data-no-swipe=""
         aria-label="Grafik per kategori. Panah kiri dan kanan memindah bulan."
         onPointerDown={onDown} onPointerMove={onMove} onPointerUp={stop} onPointerCancel={stop}
         onPointerLeave={stop} onKeyDown={onKeyDown}
         className="relative mt-3 w-full cursor-crosshair select-none touch-pan-y">
      <svg role="img" aria-label={ariaLabel} viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full">
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={PL} x2={W - 6} y1={y(top * f)} y2={y(top * f)} stroke="currentColor" strokeOpacity="0.12" />
            <text x="0" y={y(top * f) + 3.5} fontSize="10" fill="currentColor" className="text-muted">{f === 0 ? '0' : fmtAxis(top * f)}</text>
          </g>
        ))}
        {active != null && <rect x={x(active) - colW / 2} y={TOP - 2} width={colW} height={BASE - TOP + 8} rx="10" fill="currentColor" className="text-brand-600" fillOpacity="0.09" />}
        {ordered.map((s) => {
          const on = s.key === focus
          return (
            <polyline key={s.key} fill="none" stroke={s.style.color} strokeLinecap="round" strokeLinejoin="round"
                      strokeWidth={on ? 3.4 : 2} strokeDasharray={s.style.dash ?? undefined}
                      opacity={dim && !on ? 0.5 : 1} points={pts(s)} />
          )
        })}
        {active != null && ordered.map((s) => (
          <circle key={s.key} cx={x(active)} cy={y(s.values[active])} r={s.key === focus ? 5 : 3.5}
                  fill={s.style.color} stroke="#fff" strokeWidth="1.5" />
        ))}
        {months.map((m, i) => (n - 1 - i) % step === 0 ? (
          <text key={m} x={x(i)} y="172" textAnchor="middle" fontSize="10.5" fill="currentColor"
                className={i === active ? 'font-bold text-ink' : 'text-muted'}>{fmtMonth(m)}</text>
        ) : null)}
      </svg>
    </div>
  )
}
