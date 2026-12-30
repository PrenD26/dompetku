import { useState } from 'react'
import { maskedRupiah, useMasked } from '../../lib/util/format'
import Icon from '../ui/Icon'
import Collapse from '../ui/Collapse'
import { EYEBROW } from '../ui/PanelParts'
import { KelolaTitle } from '../layout/KelolaFrame'
import { DESK_COL, DESK_SPLIT } from '../layout/Desktop'
import { StatRow } from '../ui/DetailParts'
import { CashflowNotes, CashflowStatus, shortDate } from './CashflowCard'

/* Isi layar "Arus ke depan" (dulu "Arus kas"): Riwayat menunjukkan yang SUDAH terjadi, layar ini yang AKAN
   terjadi. Susunan: kartu berwarna berisi saldo terendah sebelum gajian dan grafik saldo, lalu jadwal urut
   waktu dalam dua kelompok (sebelum dan sesudah siklus berganti) dengan perkiraan sisa saldo per tanggal,
   angka pembanding, dan cara menghitung yang dilipat.
   `forecast` = hasil `forecast()` dengan `horizon` (lihat `arusDepan` di `useDashboardData`).
   Tidak ada tombol aksi di sini: panel ini untuk memeriksa, bukan mencatat. */

const closeIcon = <Icon name="x" size={18} />

const at = (day) => new Date(day + 'T00:00:00')
const monthShort = (day) => at(day).toLocaleDateString('id-ID', { month: 'short' })
const weekday = (day) => at(day).toLocaleDateString('id-ID', { weekday: 'short' })

const toneOf = (e) => (e.kind === 'masuk' ? 'bg-pos' : String(e.id).startsWith('debt:') ? 'bg-[var(--amber)]' : 'bg-brand-500')

/* Grafik saldo bertangga: saldo berubah per hari, bukan miring di antara dua tanggal. */
function StepChart({ series, cycleEnd }) {
  if (series.length < 2) return null
  const values = series.map((p) => p.typical)
  const min = Math.min(0, ...values)
  const span = Math.max(...values) - min || 1
  const X = (i) => ((i / (series.length - 1)) * 100).toFixed(2)
  const Y = (v) => (3 + (1 - (v - min) / span) * 34).toFixed(2)
  const line = values.map((v, i) => (i ? `H${X(i)}V${Y(v)}` : `M0,${Y(v)}`)).join('')
  const turn = series.findIndex((p) => p.date > cycleEnd)
  return (
    <div role="img" aria-label="Grafik perkiraan saldo ke depan" className="mt-3">
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true" className="block h-24 w-full overflow-visible">
        <path d={`${line}V40H0Z`} fill="currentColor" fillOpacity="0.16" />
        <path d={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {turn > 0 && (
          <line x1={X(turn)} x2={X(turn)} y1="0" y2="40" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1"
                strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      <div className="mt-1.5 flex justify-between text-[11px] font-semibold">
        <span>Hari ini</span>
        <span>{shortDate(series[series.length - 1].date)}</span>
      </div>
    </div>
  )
}

/* Satu kelompok jadwal. Sisa saldo ditulis sekali per tanggal, di baris terakhir tanggal itu. */
function Group({ title, events, balanceOn, empty }) {
  return (
    <section className="mt-4">
      <h2 className={'m-0 mb-2 px-2 ' + EYEBROW}>{title}</h2>
      <div className="overflow-hidden rounded-card border border-line bg-white">
        {events.length === 0 ? (
          <p className="m-0 px-[18px] py-3 text-[13px] text-muted">{empty}</p>
        ) : (
          <ul className="m-0 list-none p-0 [&>*+*]:border-t [&>*+*]:border-line">
            {events.map((e, i) => {
              const lastOfDay = events[i + 1]?.date !== e.date
              return (
                <li key={e.id} className="flex min-h-[60px] items-center gap-3 px-4 py-2.5">
                  <div aria-label={shortDate(e.date)} className="w-[52px] shrink-0 whitespace-nowrap text-center">
                    <div className="text-[17px] font-extrabold leading-none tabular-nums">{at(e.date).getDate()}</div>
                    <div className="mt-1 text-[10.5px] font-semibold text-muted">{weekday(e.date)} · {monthShort(e.date)}</div>
                  </div>
                  <span aria-hidden="true" className={'h-8 w-1 shrink-0 rounded-full ' + toneOf(e)} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-bold">{e.label}</div>
                    {e.overdue && <div className="text-[11px] font-bold text-neg">Terlewat</div>}
                    {lastOfDay && <div className="text-[11.5px] tabular-nums text-muted">Sisa {maskedRupiah(balanceOn[e.date])}</div>}
                  </div>
                  <div className={'shrink-0 text-[13.5px] font-extrabold tabular-nums ' + (e.kind === 'masuk' ? 'text-pos' : '')}>
                    {e.kind === 'masuk' ? '+' : '−'} {maskedRupiah(e.amount)}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}

export default function CashflowPanel({ forecast, onClose }) {
  useMasked()
  const [help, setHelp] = useState(false)
  if (!forecast?.enough) {
    return (
      <div>
        <KelolaTitle title="Arus ke depan" onClose={onClose} closeIcon={closeIcon} />
        <p className="mt-3 rounded-card border border-dashed border-line bg-white p-5 text-[13px] text-muted">
          Belum cukup data. Perkiraan muncul setelah ada jadwal berulang (gaji/tagihan),
          anggaran kategori, atau belanja dari dua siklus.
        </p>
      </div>
    )
  }

  const { start, series, events, cycleEnd, endCycle, scheduledCycle, lowCycle, lowCycleDate, payday,
    variablePerDay, budgetPerDay } = forecast
  const balanceOn = Object.fromEntries(series.map((p) => [p.date, p.typical]))
  const now = events.filter((e) => e.date <= cycleEnd)
  const later = events.filter((e) => e.date > cycleEnd)

  return (
    <div>
      <KelolaTitle title="Arus ke depan" onClose={onClose} closeIcon={closeIcon} />

      <div className={DESK_SPLIT}>
      <div className={DESK_COL}>
        <section className="mt-3 rounded-card bg-[var(--wgt-solid)] p-[18px] text-[var(--wgt-on-solid)]">
          <div className="text-[13px] font-semibold">{payday ? 'Terendah sebelum gajian' : 'Terendah siklus ini'}</div>
          <div className="mt-0.5 text-[32px] font-extrabold leading-tight tracking-[-0.02em] tabular-nums">
            {maskedRupiah(lowCycle)}
          </div>
          <div className="text-[12.5px] font-semibold">
            {shortDate(lowCycleDate)} · akhir siklus {maskedRupiah(endCycle)}
          </div>
          <div className="mt-2 flex w-fit max-w-full rounded-full bg-white [&>div]:mt-0">
            <CashflowStatus forecast={{ start, low: lowCycle, lowDate: lowCycleDate }} />
          </div>
          <StepChart series={series} cycleEnd={cycleEnd} />
        </section>
        <CashflowNotes notes={forecast.notes} />

        <Group title={payday ? 'Sebelum gajian' : 'Siklus ini'} events={now} balanceOn={balanceOn}
               empty="Tidak ada jadwal di sisa siklus ini." />
      </div>

      <div className={DESK_COL}>
        <Group title={payday ? 'Gajian dan setelahnya' : 'Siklus berikutnya'} events={later} balanceOn={balanceOn}
               empty="Belum ada jadwal." />

        <div className="mt-4 overflow-hidden rounded-card border border-line bg-white px-[18px] [&>*+*]:border-t [&>*+*]:border-line">
          <StatRow label="Saldo sekarang" value={maskedRupiah(start)} />
          <StatRow label="Akhir siklus, hanya tagihan" sub="tanpa kebiasaan belanja" value={maskedRupiah(scheduledCycle)} />
        </div>

      <div className="mt-4 overflow-hidden rounded-card border border-line bg-white">
        <button type="button" onClick={() => setHelp((v) => !v)} aria-expanded={help}
                className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-2 px-[18px] py-3">
          <span className={EYEBROW}>Cara menghitung</span>
          <Icon name="chevron-down" size={13}
                className={'shrink-0 text-muted transition-transform ' + (help ? 'rotate-180' : '')} />
        </button>
        <Collapse open={help}>
          <ul className="m-0 list-disc px-[18px] pb-4 pl-8 text-[12px] leading-relaxed text-muted">
            <li>Sisa per tanggal sudah dikurangi perkiraan belanja harian.</li>
            <li>Belanja harian {maskedRupiah(variablePerDay)}/hari dari median tiga siklus.</li>
            <li>Sisa anggaran {maskedRupiah(budgetPerDay)}/hari untuk kategori tanpa tagihan berulang.</li>
            <li>Transfer antar wallet tidak dihitung (hanya pindah uang).</li>
          </ul>
        </Collapse>
      </div>
      </div>
      </div>
    </div>
  )
}
