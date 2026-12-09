import { useId } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { DRAW } from '../../lib/view/motion'
import { useGerak } from '../../lib/view/smooth'

/* Grafik perkiraan saldo. Tanpa sumbu angka (yang penting bentuk turunnya,
   bukan skala), tapi tiga hal diberi tanda supaya terbaca sekilas: titik awal,
   titik akhir, dan titik terendah. Bila garisnya melewati nol, garis nol putus-
   putus digambar. Titik berupa elemen HTML (bukan lingkaran SVG) karena SVG
   memakai `preserveAspectRatio="none"` dan akan menggepengkan lingkaran. */

const shortDate = (day) =>
  day ? new Date(day + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : ''

const Dot = ({ x, y, tone, big = false }) => (
  <span aria-hidden="true"
        className={'absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white ' + tone + (big ? ' h-3.5 w-3.5' : ' h-2.5 w-2.5')}
        style={{ left: `${x}%`, top: `${(y / 40) * 100}%` }} />
)

export default function CashflowChart({ series = [], negative = false, className = '' }) {
  const id = useId()
  const osReduce = useReducedMotion()
  const level = useGerak()
  const noDraw = osReduce || level !== 'penuh'
  const values = series.map((s) => s.typical)
  if (values.length < 2) return null

  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const X = (i) => (i / (values.length - 1)) * 100
  const Y = (v) => 5 + (1 - (v - min) / span) * 30
  const line = values.map((v, i) => `${X(i).toFixed(2)},${Y(v).toFixed(2)}`).join(' ')
  const lowAt = values.indexOf(min)
  const last = values.length - 1
  const showLow = lowAt > 0 && lowAt < last
  const crosses = min < 0 && max > 0
  const tone = negative ? 'text-neg' : 'text-brand-500'
  const bg = negative ? 'bg-neg' : 'bg-brand-500'

  return (
    <div className={className}>
      <div role="img" aria-label="Grafik perkiraan saldo sampai akhir siklus" className={'relative mt-3 h-28 ' + tone}>
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="currentColor" stopOpacity="0.22" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          {crosses && (
            <line x1="0" x2="100" y1={Y(0)} y2={Y(0)} stroke="currentColor" strokeOpacity="0.35" strokeWidth="1"
                  strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
          )}
          <motion.polygon points={`0,40 ${line} 100,40`} fill={`url(#${id})`}
                          initial={noDraw ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={DRAW} />
          <motion.polyline points={line} fill="none" stroke="currentColor" strokeWidth="2.5"
                    vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round"
                    initial={noDraw ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={DRAW} />
        </svg>
        <Dot x={0} y={Y(values[0])} tone="bg-muted" />
        {showLow && <Dot x={X(lowAt)} y={Y(min)} tone={min < 0 ? 'bg-neg' : 'bg-[var(--amber)]'} />}
        <Dot x={100} y={Y(values[last])} tone={bg} big />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted">
        <span>Hari ini</span>
        {showLow && <span>Terendah {shortDate(series[lowAt].date)}</span>}
        <span>{shortDate(series[last].date)}</span>
      </div>
    </div>
  )
}
