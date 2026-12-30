import { useMemo, useState } from 'react'
import { maskedRingkas, maskedRupiah, useMasked } from '../../lib/util/format'
import { areaPath } from '../../lib/finance/area'
import { RENTANG, trenKekayaan } from '../../lib/finance/trenKekayaan'
import { fitFontSize } from '../../lib/util/fit'
import { EmptyNote, GroupCard } from '../ui/DetailParts'

/* Tren Total Kekayaan di rincian Total Kekayaan: kartu berwarna berisi perubahan dalam rentang terpilih
   (3 bulan, 6 bulan, 1 tahun), grafik area, dan pilihan rentang; di bawahnya kartu putih "Penyumbang
   perubahan" (saldo wallet dan investasi). Logikanya di `lib/finance/trenKekayaan.js`.

   Hanya baca. Saat angka disamarkan (ikon mata di hero), nominal ikut tersamar, tanda naik/turun dan bilah
   penyumbang disembunyikan; tinggi kartu tetap. */

const shortDay = (day) => new Date(day + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
const signedPct = (pct) => `${pct < 0 && Math.abs(pct) >= 0.05 ? '-' : '+'}${Math.abs(pct).toFixed(1).replace('.', ',')}%`

export default function WealthTrend({ snapshots = [], total = 0, investTotal = 0, groupNow = 0 }) {
  const masked = useMasked()
  const [months, setMonths] = useState(6)
  const [todayKey] = useState(() => new Date().toLocaleDateString('en-CA'))
  const t = useMemo(
    () => trenKekayaan({ snapshots, total, investasi: investTotal, groupNow, months, todayKey }),
    [snapshots, total, investTotal, groupNow, months, todayKey],
  )
  const nama = RENTANG.find((r) => r.months === months)?.nama ?? ''

  if (!t.enough) {
    return (
      <section className="mt-3 rounded-card border border-dashed border-line bg-white p-5 text-[13px] text-muted">
        Grafik perubahan muncul setelah Avara punya riwayat kekayaan sedikitnya dua hari.
      </section>
    )
  }

  const path = areaPath(t.chart.map((p) => p.val), { w: 320, h: 110, top: 10, bottom: 4, left: 0, right: 0 })
  const sign = masked ? '' : t.up ? '+ ' : '\u2212 '
  const sumAbs = t.parts.reduce((s, p) => s + Math.abs(p.diff), 0)

  return (
    <>
      <section className="wgt wgt-solid wgt-wide mt-3" data-wealth-trend>
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-[13px] font-semibold opacity-85">Perubahan {nama}</span>
          {t.pct != null && (
            <span aria-hidden={masked || undefined}
                  className={'shrink-0 rounded-xl bg-white/20 px-2.5 py-1 text-[12.5px] font-bold ' + (masked ? 'invisible' : '')}>
              {signedPct(t.pct)}
            </span>
          )}
        </div>
        <div className="min-w-0 [container-type:inline-size]">
          <div aria-live="polite" style={{ fontSize: fitFontSize(maskedRupiah(Math.abs(t.diff)), { max: '34px' }) }}
               className="mt-1 font-extrabold tracking-[-0.02em] tabular-nums">
            {sign}{maskedRupiah(Math.abs(t.diff))}
          </div>
        </div>

        <div className="relative mt-3 h-[110px]">
          <svg viewBox={`0 0 ${path.w} ${path.h}`} preserveAspectRatio="none" role="img"
               aria-label={`Grafik Total Kekayaan ${nama} terakhir, ${t.up ? 'naik' : 'turun'}`}
               className="absolute inset-0 h-full w-full overflow-visible">
            <path d={path.area} fill="currentColor" fillOpacity=".16" />
            <path d={path.line} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          <span aria-hidden="true" className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current"
                style={{ left: `${(path.last.x / path.w) * 100}%`, top: `${(path.last.y / path.h) * 100}%` }} />
        </div>
        <div className="mt-1.5 flex justify-between gap-2 text-[11.5px] font-semibold opacity-90">
          <span>{shortDay(t.first.day)}</span>
          <span className="min-w-0 truncate">Tertinggi {maskedRingkas(t.high.val)} · {shortDay(t.high.day)}</span>
          <span>Hari ini</span>
        </div>
        {t.terbatas && <p className="m-0 mt-1.5 text-[11.5px] opacity-85">Riwayat baru ada sejak {shortDay(t.sejak)}.</p>}

        <div role="group" aria-label="Rentang waktu" className="mt-3 flex gap-1.5">
          {RENTANG.map((r) => {
            const on = r.months === months
            return (
              <button key={r.months} type="button" aria-pressed={on} onClick={() => setMonths(r.months)}
                      className={'min-h-11 flex-1 cursor-pointer rounded-full text-[14px] font-extrabold '
                        + (on ? 'bg-white text-[var(--wgt-solid)]' : 'bg-white/20')}>
                {r.label}
              </button>
            )
          })}
        </div>
      </section>

      <GroupCard title={`Penyumbang perubahan, ${nama}`}>
        {t.parts.map((p) => (
          <div key={p.key} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-semibold">{p.label}</div>
              <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--chip)]">
                {!masked && sumAbs > 0 && (
                  <div className={'h-full rounded-full ' + (p.diff < 0 ? 'bg-neg' : 'bg-pos')}
                       style={{ width: `${(Math.abs(p.diff) / sumAbs) * 100}%` }} />
                )}
              </div>
            </div>
            <b className={'shrink-0 text-right text-[13.5px] tabular-nums ' + (masked ? '' : p.diff < 0 ? 'text-neg' : p.diff > 0 ? 'text-pos' : '')}>
              {masked ? '' : p.diff < 0 ? '\u2212 ' : p.diff > 0 ? '+ ' : ''}{maskedRupiah(Math.abs(p.diff))}
            </b>
          </div>
        ))}
        <EmptyNote>Bagian tabungan bersama dihitung dengan nilai sekarang, jadi tidak ikut mengubah grafik.</EmptyNote>
      </GroupCard>
    </>
  )
}
