import { compact } from './format'

/* Donat total per kategori. Irisnya memakai warna garis kategori (LINE_STYLES) supaya
   sama dengan legenda lama; nama, persen, dan nominal tetap ada di daftar di bawahnya,
   jadi warna bukan satu-satunya petunjuk. */
const DONUT_R = 78
const DONUT_C = 2 * Math.PI * DONUT_R
export default function Donut({ slices, total, label, ariaLabel }) {
  const sum = slices.reduce((t, x) => t + x.value, 0)
  let at = 0
  return (
    <div className="relative mx-auto h-[200px] w-[200px]">
      <svg viewBox="0 0 200 200" width="200" height="200" role="img" aria-label={ariaLabel} className="block">
        <g fill="none" strokeWidth="20" transform="rotate(-90 100 100)">
          <circle cx="100" cy="100" r={DONUT_R} style={{ stroke: 'var(--chip)' }} />
          {sum > 0 && slices.map((x) => {
            const len = (x.value / sum) * DONUT_C
            const el = (
              <circle key={`${x.key}-${len}`} className="donut-in" cx="100" cy="100" r={DONUT_R} stroke={x.color}
                      strokeDasharray={`${Math.max(len - (slices.length > 1 ? 3 : 0), 0.01)} ${DONUT_C}`}
                      strokeDashoffset={-at} />
            )
            at += len
            return el
          })}
        </g>
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <div className="text-[12px] font-semibold text-muted">{label}</div>
        <div className="text-[20px] font-extrabold tabular-nums">Rp {compact(total)}</div>
      </div>
    </div>
  )
}
