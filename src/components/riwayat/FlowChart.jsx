import { rupiah } from '../../lib/util/format'
import { compact, label } from './format'

/* Langkah sumbu nilai grafik garis: 1/2/3/5 × 10^n terkecil yang membuat nilai tertinggi
   muat dalam paling banyak empat selang, jadi label kanan selalu angka bulat (500 rb, 1 jt, 3 jt). */
function niceStep(max) {
  const base = 10 ** Math.floor(Math.log10(Math.max(max, 1) / 4))
  for (const m of [1, 2, 3, 5, 10]) if (Math.ceil(max / (m * base)) <= 4) return m * base
  return 10 * base
}
/* Grafik garis Masuk dan keluar: dua garis per bulan, sumbu nilai di kanan, bulan terpilih
   disorot kapsul tipis + dua titik. Garis digambar dalam viewBox 0-100 yang direntangkan
   (`non-scaling-stroke` menjaga tebal garis); titik dan label berupa elemen HTML supaya
   tidak ikut melar. Tiap bulan = satu tombol transparan selebar kolomnya. */
export default function FlowChart({ rows, month, colFmt, onPick }) {
  const n = rows.length
  const max = Math.max(0, ...rows.flatMap((r) => [Number(r.income), Number(r.expense)]))
  const step = niceStep(max)
  const parts = Math.max(2, Math.ceil(max / step))
  const top = parts * step
  const y = (v) => 100 - (Number(v) / top) * 100
  const x = (i) => ((i + 0.5) / n) * 100
  const line = (key) => rows.map((r, i) => `${x(i)},${y(r[key])}`).join(' ')
  const sel = rows.findIndex((r) => r.month === month)
  const dense = n > 18
  const every = n <= 8 ? 1 : Math.ceil(n / 6)
  const cols = { gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }
  const ticks = Array.from({ length: parts + 1 }, (_, i) => i * step)
  return (
    <div className="mt-3 flex items-start gap-2">
      <div className="min-w-0 flex-1" role="group" aria-label={`Grafik masuk dan keluar per bulan, skala 0 sampai ${compact(top)} rupiah`}>
        <div className="relative h-[150px]">
          {ticks.map((t, i) => (
            <div key={t} aria-hidden="true" className="absolute inset-x-0 border-t border-line" style={{ top: `${100 - (i / parts) * 100}%` }} />
          ))}
          {sel >= 0 && (
            <div aria-hidden="true" className={'absolute inset-y-0 bg-[var(--chip)] ' + (dense ? 'rounded-sm' : 'rounded-2xl')}
                 style={{ left: `${(sel / n) * 100}%`, width: `${100 / n}%` }} />
          )}
          <svg key={line('income') + line('expense')} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="flow-in absolute inset-0 h-full w-full overflow-visible">
            <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={dense ? 2 : 3} vectorEffect="non-scaling-stroke">
              <polyline points={line('income')} stroke="var(--color-brand-500)" vectorEffect="non-scaling-stroke" />
              <polyline points={line('expense')} stroke="var(--neg)" vectorEffect="non-scaling-stroke" />
            </g>
          </svg>
          {sel >= 0 && ['income', 'expense'].map((k) => (
            <span key={k} aria-hidden="true"
                  className={'absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white ' + (k === 'income' ? 'bg-brand-500' : 'bg-neg')}
                  style={{ left: `${x(sel)}%`, top: `${y(rows[sel][k])}%` }} />
          ))}
          <div className="absolute inset-0 grid" style={cols}>
            {rows.map((r) => (
              <button key={r.month} type="button" aria-haspopup="dialog" aria-current={r.month === month ? 'true' : undefined}
                      aria-label={`Lihat transaksi ${label(r.month)} · masuk ${rupiah(Number(r.income))}, keluar ${rupiah(Number(r.expense))}`}
                      onClick={() => onPick(r.month)}
                      className="cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400" />
            ))}
          </div>
        </div>
        <div className="mt-1.5 grid" style={cols} aria-hidden="true">
          {rows.map((r, i) => (
            <span key={r.month} className={'flex min-w-0 justify-center text-[10.5px] ' + (i === sel ? 'font-bold text-ink' : 'text-muted')}>
              {(n - 1 - i) % every === 0 && <span className="whitespace-nowrap">{label(r.month, colFmt)}</span>}
            </span>
          ))}
        </div>
      </div>
      <div className="relative h-[150px] w-11 shrink-0" aria-hidden="true">
        {ticks.map((t, i) => (
          <span key={t} className="absolute right-0 -translate-y-1/2 text-[11px] tabular-nums text-muted" style={{ top: `${100 - (i / parts) * 100}%` }}>
            {t === 0 ? '0' : compact(t)}
          </span>
        ))}
      </div>
    </div>
  )
}
