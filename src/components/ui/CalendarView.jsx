import { useState } from 'react'
import Icon from './Icon'

const DOW = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const ymd = (d) => d.toLocaleDateString('en-CA')
const nav = 'grid h-9 w-9 cursor-pointer place-items-center rounded-xl text-brand-600'
const head = 'inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-1.5 text-sm font-extrabold hover:bg-brand-100'
const cell = 'grid cursor-pointer place-items-center rounded-xl text-sm font-bold '

export default function CalendarView({ cur, setCur, selected, counts = {}, onPick }) {
  const [level, setLevel] = useState('day')
  const today = ymd(new Date())
  const [y, m] = cur.split('-').map(Number)
  const dec = Math.floor(y / 10) * 10

  const move = (n) => {
    if (level === 'day') setCur(ymd(new Date(y, m - 1 + n, 1)))
    else if (level === 'month') setCur(ymd(new Date(y + n, m - 1, 1)))
    else setCur(ymd(new Date(y + n * 10, m - 1, 1)))
  }

  const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7
  const days = [...Array(offset).fill(null), ...Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => i + 1)]
  const key = (d) => `${cur.slice(0, 7)}-${String(d).padStart(2, '0')}`
  const thisMonth = today.slice(0, 7)

  return (
    <div>
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Sebelumnya" onClick={() => move(-1)} className={nav}><Icon name="chevron-left" size={18} /></button>
        {level === 'day' && (
          <button type="button" className={head} onClick={() => setLevel('month')}>
            {new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
            <Icon name="chevron-down" size={14} />
          </button>
        )}
        {level === 'month' && (
          <button type="button" className={head} onClick={() => setLevel('year')}>{y}<Icon name="chevron-down" size={14} /></button>
        )}
        {level === 'year' && <span className="px-3 py-1.5 text-sm font-extrabold">{dec}–{dec + 9}</span>}
        <button type="button" aria-label="Berikutnya" onClick={() => move(1)} className={nav}><Icon name="chevron-right" size={18} /></button>
      </div>

      <div key={level} className="anim-fade">
        {level === 'day' && (
          <>
            <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted">
              {DOW.map((d) => <div key={d}>{d}</div>)}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {days.map((d, i) => {
                if (!d) return <span key={'e' + i} />
                const k = key(d)
                const sel = k === selected
                return (
                  <button type="button" key={k} onClick={() => onPick(k)} aria-pressed={sel} aria-label={k}
                          className={cell + 'relative h-10 ' + (sel ? 'bg-brand-500 text-white' : k === today ? 'border border-brand-500 text-brand-600' : '')}>
                    {d}
                    {counts[k] > 0 && <span className={'absolute bottom-1.5 h-1 w-1 rounded-full ' + (sel ? 'bg-white' : 'bg-brand-500')} />}
                  </button>
                )
              })}
            </div>
          </>
        )}

        {level === 'month' && (
          <div className="mt-3 grid grid-cols-4 gap-2">
            {MON.map((n, i) => {
              const k = `${y}-${String(i + 1).padStart(2, '0')}`
              const sel = selected?.slice(0, 7) === k
              return (
                <button type="button" key={n} onClick={() => { setCur(`${k}-01`); setLevel('day') }}
                        className={cell + 'h-12 ' + (sel ? 'bg-brand-500 text-white' : k === thisMonth ? 'border border-brand-500 text-brand-600' : 'hover:bg-brand-100')}>
                  {n}
                </button>
              )
            })}
          </div>
        )}

        {level === 'year' && (
          <div className="mt-3 grid grid-cols-4 gap-2">
            {Array.from({ length: 12 }, (_, i) => dec - 1 + i).map((yr) => {
              const out = yr < dec || yr > dec + 9
              const sel = selected?.slice(0, 4) === String(yr)
              return (
                <button type="button" key={yr} onClick={() => { setCur(`${yr}-${String(m).padStart(2, '0')}-01`); setLevel('month') }}
                        className={cell + 'h-12 ' + (sel ? 'bg-brand-500 text-white' : String(yr) === today.slice(0, 4) ? 'border border-brand-500 text-brand-600' : 'hover:bg-brand-100') + (out && !sel ? ' opacity-45' : '')}>
                  {yr}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}