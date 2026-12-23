import { useRef, useState } from 'react'
import { motion } from 'motion/react'
import Icon from './Icon'
import { SLIDE } from '../../lib/view/motion'

const DOW = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const ymd = (d) => d.toLocaleDateString('en-CA')
const nav = 'grid h-11 w-11 cursor-pointer place-items-center rounded-full text-ink'
const head = 'inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-full bg-[var(--chip2)] px-4 text-sm font-extrabold'
const cell = 'grid cursor-pointer place-items-center rounded-xl font-bold '
/* Ukuran tanggal di lembar Tanggal & waktu: grid mengisi tinggi yang tersedia,
   barisnya mengikuti jumlah minggu (5 atau 6) dan tingginya dibatasi 48 px supaya
   tidak membengkak di layar tinggi. Di layar pendek baris mengecil otomatis. */
const dayCell = (fill) => fill ? 'aspect-square h-[min(100%,9vw,40px)] min-h-0 self-center justify-self-center !rounded-full text-[16px] leading-none ' : 'mx-auto h-10 w-10 !rounded-full text-sm '
/* Pindah tampilan kalender (hari → bulan → tahun dan kembali) lebih lambat sedikit
   dari pindah bulan biasa, dengan geser + skala kecil supaya pergantian lapisan terasa. */
const SWAP = { ...SLIDE, duration: SLIDE.duration * 1.25 }
const DEPTH = { day: 0, month: 1, year: 2 }
/* Geser mendatar sejauh ini (px) pindah bulan; gerak yang lebih tegak dibiarkan untuk gulir. */
const SWIPE_MIN = 40

export default function CalendarView({ cur, setCur, selected, counts = {}, onPick, fill = false }) {
  const [level, setLevel] = useState('day')
  const [dir, setDir] = useState(0)
  const today = ymd(new Date())
  const [y, m] = cur.split('-').map(Number)
  const dec = Math.floor(y / 10) * 10
  const viewKey = level === 'day' ? cur.slice(0, 7) : level === 'month' ? String(y) : String(dec)

  const toLevel = (l) => { setDir(DEPTH[l] > DEPTH[level] ? 1 : -1); setLevel(l) }

  const move = (n) => {
    setDir(n)
    if (level === 'day') setCur(ymd(new Date(y, m - 1 + n, 1)))
    else if (level === 'month') setCur(ymd(new Date(y + n, m - 1, 1)))
    else setCur(ymd(new Date(y + n * 10, m - 1, 1)))
  }

  /* Geser kiri = berikutnya, kanan = sebelumnya. Klik sisa geseran ditelan supaya tanggal tidak ikut terpilih. */
  const drag = useRef(null)
  const swiped = useRef(false)
  const swipe = {
    onPointerDown: (e) => { swiped.current = false; drag.current = e.isPrimary ? { x: e.clientX, y: e.clientY } : null },
    onPointerUp: (e) => {
      const from = drag.current
      drag.current = null
      if (!from) return
      const dx = e.clientX - from.x
      if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(e.clientY - from.y) * 1.5) return
      swiped.current = true
      move(dx < 0 ? 1 : -1)
    },
    onPointerCancel: () => { drag.current = null },
    onClickCapture: (e) => {
      if (!swiped.current || !e.detail) return
      swiped.current = false
      e.preventDefault()
      e.stopPropagation()
    },
  }

  const offset = new Date(y, m - 1, 1).getDay()
  const daysInMonth = new Date(y, m, 0).getDate()
  const days = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)]
  const weeks = Math.ceil((offset + daysInMonth) / 7)
  const key = (d) => `${cur.slice(0, 7)}-${String(d).padStart(2, '0')}`
  const thisMonth = today.slice(0, 7)

  return (
    <div className={fill ? 'flex h-full min-h-0 flex-col' : undefined}>
      <div className="flex shrink-0 items-center justify-between">
        <button type="button" aria-label="Sebelumnya" onClick={() => move(-1)} className={nav}><Icon name="chevron-left" size={18} /></button>
        {level === 'day' && (
          <button type="button" className={head} onClick={() => toLevel('month')}>
            {new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
            <Icon name="chevron-down" size={14} />
          </button>
        )}
        {level === 'month' && (
          <button type="button" className={head} onClick={() => toLevel('year')}>{y}<Icon name="chevron-down" size={14} /></button>
        )}
        {level === 'year' && <span className="px-3 py-1.5 text-sm font-extrabold">{dec}–{dec + 9}</span>}
        <button type="button" aria-label="Berikutnya" onClick={() => move(1)} className={nav}><Icon name="chevron-right" size={18} /></button>
      </div>

      <div {...swipe} data-no-swipe="" className={'touch-pan-y select-none ' + (fill ? 'flex min-h-0 flex-1 flex-col' : '')}>
      <motion.div key={level + ':' + viewKey}
                  initial={{ opacity: 0, x: dir * 26, scale: dir ? 0.96 : 1 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }} transition={SWAP}
                  className={fill ? 'flex min-h-0 flex-1 flex-col' : undefined}>
        {level === 'day' && (
          <>
            <div className="mt-2 grid shrink-0 grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted">
              {DOW.map((d) => <div key={d} className={d === 'Min' ? 'text-neg' : undefined}>{d}</div>)}
            </div>
            <div className={'mt-1 grid grid-cols-7 gap-1 ' + (fill ? 'min-h-0 flex-1 content-center' : '')}
                 style={fill ? { gridTemplateRows: `repeat(${weeks}, minmax(0, 48px))` } : undefined}>
              {days.map((d, i) => {
                if (!d) return <span key={'e' + i} />
                const k = key(d)
                const sel = k === selected
                return (
                  <button type="button" key={k} onClick={() => onPick(k)} aria-pressed={sel} aria-label={k}
                          className={cell + dayCell(fill) + 'relative ' + (sel ? 'bg-brand-500 text-white' : k === today ? 'border border-brand-500 text-brand-600' : (i % 7 === 0 ? 'text-neg' : ''))}>
                    {d}
                    {counts[k] > 0 && <span className={'absolute bottom-1.5 h-1 w-1 rounded-full ' + (sel ? 'bg-white' : 'bg-brand-500')} />}
                  </button>
                )
              })}
            </div>
          </>
        )}

        {level === 'month' && (
          <div className={'mt-3 grid grid-cols-4 gap-2 text-sm ' + (fill ? 'min-h-0 flex-1 content-center' : '')}>
            {MON.map((n, i) => {
              const k = `${y}-${String(i + 1).padStart(2, '0')}`
              const sel = selected?.slice(0, 7) === k
              return (
                <button type="button" key={n} onClick={() => { setDir(-1); setCur(`${k}-01`); setLevel('day') }}
                        className={cell + 'mx-auto h-12 w-12 !rounded-full ' + (sel ? 'bg-brand-500 text-white' : k === thisMonth ? 'border border-brand-500 text-brand-600' : 'hover:bg-brand-100')}>
                  {n}
                </button>
              )
            })}
          </div>
        )}

        {level === 'year' && (
          <div className={'mt-3 grid grid-cols-4 gap-2 text-sm ' + (fill ? 'min-h-0 flex-1 content-center' : '')}>
            {Array.from({ length: 12 }, (_, i) => dec - 1 + i).map((yr) => {
              const out = yr < dec || yr > dec + 9
              const sel = selected?.slice(0, 4) === String(yr)
              return (
                <button type="button" key={yr} onClick={() => { setDir(-1); setCur(`${yr}-${String(m).padStart(2, '0')}-01`); setLevel('month') }}
                        className={cell + 'mx-auto h-12 w-12 !rounded-full ' + (sel ? 'bg-brand-500 text-white' : String(yr) === today.slice(0, 4) ? 'border border-brand-500 text-brand-600' : 'hover:bg-brand-100') + (out && !sel ? ' opacity-45' : '')}>
                  {yr}
                </button>
              )
            })}
          </div>
        )}
      </motion.div>
      </div>
    </div>
  )
}
