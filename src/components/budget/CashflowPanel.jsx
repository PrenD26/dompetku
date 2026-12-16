import { useState } from 'react'
import { maskedRupiah, useMasked } from '../../lib/util/format'
import Icon from '../ui/Icon'
import Collapse from '../ui/Collapse'
import { EYEBROW } from '../ui/PanelParts'
import { KelolaTitle } from '../layout/KelolaFrame'
import { DESK_COL, DESK_SPLIT } from '../layout/Desktop'
import { StatRow, SummaryCard } from '../ui/DetailParts'
import CashflowChart from './CashflowChart'
import { CashflowNotes, CashflowStatus, shortDate } from './CashflowCard'

/* Isi panel "Arus kas" (Modal + KelolaFrame disediakan Dashboard): rincian dari
   kartu perkiraan. Susunan: kartu ringkasan (angka, status, grafik, tiga baris
   pembanding), lalu tagihan terjadwal per tanggal, lalu cara menghitung yang
   dilipat supaya halaman tidak penuh teks.
   Tidak ada tombol aksi di sini: panel ini untuk memeriksa, bukan mencatat. */

const closeIcon = <Icon name="x" size={18} />

const dayNum = (day) => new Date(day + 'T00:00:00').getDate()
const monthShort = (day) => new Date(day + 'T00:00:00').toLocaleDateString('id-ID', { month: 'short' })

export default function CashflowPanel({ forecast, tabs = null, onClose }) {
  useMasked()
  const [help, setHelp] = useState(false)
  if (!forecast?.enough) {
    return (
      <div>
        <KelolaTitle title="Arus kas" onClose={onClose} closeIcon={closeIcon} />
        {tabs}
        <p className="mt-3 rounded-card border border-dashed border-line bg-white p-5 text-[13px] text-muted">
          Belum cukup data untuk memperkirakan arus kas. Perkiraan muncul setelah ada jadwal berulang
          (gaji atau tagihan), anggaran kategori, atau belanja dari dua siklus.
        </p>
      </div>
    )
  }

  const { start, endTypical, endScheduled, low, lowDate, until, events, series, variablePerDay, budgetPerDay } = forecast
  const byDate = []
  for (const e of events) {
    const last = byDate[byDate.length - 1]
    if (last && last.date === e.date) last.items.push(e)
    else byDate.push({ date: e.date, items: [e] })
  }
  const masuk = events.filter((e) => e.kind === 'masuk').reduce((s, e) => s + Number(e.amount), 0)
  const keluar = events.filter((e) => e.kind !== 'masuk').reduce((s, e) => s + Number(e.amount), 0)

  return (
    <div>
      <KelolaTitle title="Arus kas" onClose={onClose} closeIcon={closeIcon} />
      {tabs}

      <div className={DESK_SPLIT}>
      <div className={DESK_COL}>
      <SummaryCard eyebrow="Perkiraan saldo akhir siklus" value={maskedRupiah(endTypical)}
                   note={`sampai ${shortDate(until)}, dengan kebiasaan belanja`}>
        <CashflowStatus forecast={forecast} />
        <CashflowNotes notes={forecast.notes} />
        <CashflowChart series={series} negative={low < 0} />
        <div className="mt-3 border-t border-line [&>*+*]:border-t [&>*+*]:border-line">
          <StatRow label="Saldo sekarang" value={maskedRupiah(start)} />
          <StatRow label="Titik terendah" sub={shortDate(lowDate)} value={maskedRupiah(low)} tone={low < 0 ? 'text-neg' : ''} />
          <StatRow label="Hanya tagihan" sub="tanpa kebiasaan belanja" value={maskedRupiah(endScheduled)} />
        </div>
      </SummaryCard>
      </div>

      <div className={DESK_COL}>
      <section className="mt-4 overflow-hidden rounded-card border border-line bg-white">
        <header className="px-[18px] pb-1 pt-3.5">
          <h2 className={'m-0 ' + EYEBROW}>Tagihan &amp; pemasukan terjadwal</h2>
          {byDate.length > 0 && (
            <div className="mt-1 flex gap-4 text-[12px] font-bold tabular-nums">
              <span className="text-pos">+ {maskedRupiah(masuk)}</span>
              <span className="text-neg">− {maskedRupiah(keluar)}</span>
            </div>
          )}
        </header>
        {byDate.length === 0 ? (
          <p className="m-0 px-[18px] py-3 text-[13px] text-muted">Tidak ada tagihan terjadwal di sisa siklus ini.</p>
        ) : (
          <div className="[&>*+*]:border-t [&>*+*]:border-line">
            {byDate.map((group) => (
              <div key={group.date} className="flex gap-3 px-[18px] py-3">
                <div aria-label={shortDate(group.date)}
                     className="flex w-10 shrink-0 flex-col items-center justify-center rounded-[14px] bg-[var(--chip)] py-1.5 text-center text-brand-600">
                  <div className="text-[17px] font-extrabold leading-none tabular-nums">{dayNum(group.date)}</div>
                  <div className="mt-0.5 text-[9.5px] font-bold uppercase tracking-wide">{monthShort(group.date)}</div>
                </div>
                <div className="min-w-0 flex-1 [&>*+*]:mt-2">
                  {group.items.map((e) => (
                    <div key={e.id} className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13.5px] font-semibold">{e.label}</div>
                        {e.overdue && <div className="text-[10.5px] font-bold text-neg">Terlewat</div>}
                      </div>
                      <div className={'shrink-0 text-[13px] font-bold tabular-nums ' + (e.kind === 'masuk' ? 'text-pos' : 'text-neg')}>
                        {e.kind === 'masuk' ? '+' : '−'} {maskedRupiah(e.amount)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="mt-4 overflow-hidden rounded-card border border-line bg-white">
        <button type="button" onClick={() => setHelp((v) => !v)} aria-expanded={help}
                className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-2 px-[18px] py-3">
          <span className={EYEBROW}>Cara menghitung</span>
          <Icon name="chevron-down" size={13}
                className={'shrink-0 text-muted transition-transform ' + (help ? 'rotate-180' : '')} />
        </button>
        <Collapse open={help}>
          <ul className="m-0 list-disc px-[18px] pb-4 pl-8 text-[12px] leading-relaxed text-muted">
            <li>Belanja harian {maskedRupiah(variablePerDay)}/hari dari median tiga siklus.</li>
            <li>Sisa anggaran {maskedRupiah(budgetPerDay)}/hari untuk kategori tanpa tagihan berulang.</li>
            <li>Transfer antar wallet tidak dihitung karena hanya memindahkan uang.</li>
          </ul>
        </Collapse>
      </div>
      </div>
      </div>
    </div>
  )
}
