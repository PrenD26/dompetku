import { maskedRupiah, useMasked } from '../../lib/util/format'
import { card } from '../../lib/view/ui'
import Icon from '../ui/Icon'
import { EYEBROW } from '../ui/PanelParts'
import CashflowChart from './CashflowChart'

/* Kartu perkiraan saldo sampai akhir siklus.

   Angka besar memakai skenario "dengan kebiasaan" (tagihan + median belanja
   harian) karena itu yang paling mendekati kenyataan; skenario "hanya tagihan"
   tetap ditulis di kaki kartu supaya pengguna bisa melihat batas atasnya.
   Status (aman / menipis / minus) berupa satu pil di bawah angka, bukan dua
   spanduk terpisah, supaya kartu tidak memanjang saat saldo bermasalah.

   `useMasked()` dipanggil di sini supaya kartu ikut berubah saat tombol mata di
   hero ditekan - sama seperti kartu Total Saldo di Ringkasan. */

export const shortDate = (day) =>
  day ? new Date(day + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : ''

/* Pil status, dipakai juga oleh panel rincian. */
export function CashflowStatus({ forecast }) {
  const { start, low, lowDate } = forecast
  const down = low < 0
  const thin = !down && start > 0 && low < start * 0.15
  const cls = down
    ? 'bg-[var(--alert-bg)] text-neg'
    : thin ? 'bg-[var(--warn-bg)] text-[var(--amber)]' : 'bg-[var(--ok-bg)] text-pos'
  return (
    <div className={'mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold ' + cls}>
      <Icon name={down || thin ? 'trend' : 'check'} size={12} className={'shrink-0 ' + (down ? 'rotate-180' : '')} />
      <span className="min-w-0 truncate">
        {down && `Diperkirakan minus ${maskedRupiah(-low)} pada ${shortDate(lowDate)}`}
        {thin && `Menipis ke ${maskedRupiah(low)} pada ${shortDate(lowDate)}`}
        {!down && !thin && 'Aman sampai akhir siklus'}
      </span>
    </div>
  )
}

export default function CashflowCard({ forecast, onOpen, embedded = false }) {
  useMasked()
  if (!forecast?.enough) return null

  const { start, endTypical, endScheduled, low, until, series } = forecast

  return (
    <section className={embedded ? '' : card + ' mt-4'}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className={EYEBROW}>Perkiraan</div>
          <h2 className="m-0 truncate text-base font-extrabold">Saldo akhir siklus</h2>
        </div>
        {onOpen && (
          <button type="button" onClick={onOpen}
                  className="flex min-h-11 shrink-0 cursor-pointer items-center rounded-xl px-2 text-[12.5px] font-bold text-brand-600">
            Rincian<Icon name="chevron-right" size={12} className="ml-0.5" />
          </button>
        )}
      </div>

      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="text-[26px] font-extrabold leading-tight tabular-nums">{maskedRupiah(endTypical)}</span>
        <span className="text-[11.5px] text-muted">sampai {shortDate(until)}</span>
      </div>
      <CashflowStatus forecast={forecast} />

      <CashflowChart series={series} negative={low < 0} />

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-[var(--chip2)] px-3 py-2">
          <div className="text-[10.5px] text-muted">Saldo sekarang</div>
          <div className="mt-0.5 truncate text-[13px] font-extrabold tabular-nums">{maskedRupiah(start)}</div>
        </div>
        <div className="rounded-2xl bg-[var(--chip2)] px-3 py-2">
          <div className="text-[10.5px] text-muted">Hanya tagihan</div>
          <div className="mt-0.5 truncate text-[13px] font-extrabold tabular-nums">{maskedRupiah(endScheduled)}</div>
        </div>
      </div>

      <p className="mb-0 mt-2 text-[11px] leading-snug text-muted">
        Perkiraan dari tagihan berulang + kebiasaan belanja. Bukan jaminan.
      </p>
    </section>
  )
}
