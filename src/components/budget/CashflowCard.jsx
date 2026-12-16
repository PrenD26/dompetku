import { maskedRupiah, useMasked, maskDigits } from '../../lib/util/format'
import WidgetBadge from '../ringkasan/WidgetBadge'
import { ringkas } from '../../lib/util/ringkas'
import { fitFontSize } from '../../lib/util/fit'
import { barHeights } from '../../lib/finance/harian'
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

/* Catatan data di bawah status: apa yang belum diketahui prakiraan, supaya angkanya tidak dikira lengkap.
   Pemasukan hanya datang dari jadwal berulang; kebiasaan belanja butuh dua siklus berisi belanja. */
const NOTE_TEXT = {
  'tanpa-pemasukan': 'Belum ada jadwal pemasukan, jadi gaji tidak ikut diperkirakan. Buat jadwal gaji di Berulang.',
  'tanpa-kebiasaan': 'Kebiasaan belanja belum terbaca (butuh dua siklus berisi belanja), jadi angka hanya memakai tagihan dan anggaran.',
}
export function CashflowNotes({ notes = [] }) {
  const lines = notes.map((k) => NOTE_TEXT[k]).filter(Boolean)
  if (!lines.length) return null
  return (
    <ul className="m-0 mt-2 list-none space-y-1 p-0 text-[12px] leading-snug text-muted">
      {lines.map((t) => <li key={t}>{t}</li>)}
    </ul>
  )
}

/* Isi tab Arus kas di kartu Siklus ini (gaya One UI, docs/redesign-ringkasan.md).

   Angka besar = sisa siklus ini = masuk - keluar sejak awal siklus. Di bawahnya
   strip pengeluaran 12 hari terakhir (hari ini berwarna penuh), lalu dua chip
   Masuk dan Keluar. Bagian atas sampai strip adalah satu tombol ke panel Arus kas
   (perkiraan saldo akhir siklus ada di sana), hanya bila perkiraannya cukup data.

   Penyamaran angka kartu (ikon mata di Total Kekayaan) berlaku: digit jadi `*`.
   Batang tidak memuat angka, jadi tetap tampil. */
function CycleFlow({ onOpen, days = [], flow, next, paydayDay }) {
  const masked = useMasked()
  const mk = (s) => (masked ? maskDigits(s) : s)
  const heights = barHeights(days, { max: 56, min: 4 })
  const sisa = ringkas(flow.sisa)
  const sisaText = mk((sisa.negative ? '-' : '') + sisa.text)
  const todayTotal = days.length ? days[days.length - 1].total : 0
  const left = next ? (next.daysLeft === 1 ? 'Besok' : `${next.daysLeft} hari lagi`) : ''
  const Head = onOpen ? 'button' : 'div'
  const headProps = onOpen
    ? {
      type: 'button',
      onClick: onOpen,
      'aria-label': masked
        ? 'Sisa siklus ini, angka disembunyikan. Buka rincian arus kas'
        : `Sisa siklus ini ${maskedRupiah(flow.sisa)}. Buka rincian arus kas`,
    }
    : {}

  const chip = (tone, label, value) => (
    <div className={'min-w-0 rounded-[18px] px-3 py-[11px] [container-type:inline-size] ' + tone}>
      <div className={'text-[12px] font-semibold ' + (tone === 'wgt-pos' ? 'text-pos' : 'text-neg')}>{label}</div>
      <div data-cycle-chip={label.toLowerCase()}
           style={{ fontSize: fitFontSize(maskedRupiah(value), { max: '16px', min: 11 }) }}
           className="mt-0.5 whitespace-nowrap font-extrabold tracking-[-0.02em] tabular-nums">
        {maskedRupiah(value)}
      </div>
    </div>
  )

  return (
    <div>
      <Head {...headProps} className={'block w-full text-left ' + (onOpen ? 'cursor-pointer' : '')}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-muted"><WidgetBadge name="dompet" />Sisa siklus ini</div>
            <div data-cycle-left
                 className={'mt-0.5 flex items-baseline text-[44px] font-extrabold leading-[1.05] tracking-[-0.02em] tabular-nums ' + (flow.sisa < 0 ? 'text-neg' : '')}>
              {!sisa.unit && <span className="mr-1.5 text-[22px]">Rp</span>}
              <span>{sisaText}</span>
              {sisa.unit && <span className="ml-1 text-[22px]">{sisa.unit}</span>}
              {masked && <span className="sr-only"> (angka kartu sedang disembunyikan)</span>}
            </div>
          </div>
          {next && (
            <div className="shrink-0 text-right">
              <div className="text-[13px] font-semibold text-muted">
                {paydayDay > 1 ? 'Gajian' : 'Siklus baru'} {next.label}
              </div>
              <div className="wgt-ink mt-0.5 text-[14px] font-bold">{left}</div>
            </div>
          )}
        </div>

        <div role="img" data-cycle-bars
             aria-label={`Pengeluaran harian ${days.length} hari terakhir, hari ini ${masked ? 'disembunyikan' : maskedRupiah(todayTotal)}`}
             className="mt-4 flex h-14 items-end gap-[5px]">
          {heights.map((h, i) => (
            <span key={days[i].date} aria-hidden="true"
                  style={{
                    height: Math.max(h, 3),
                    background: i === heights.length - 1 ? 'var(--wgt-bar-on)' : 'var(--wgt-bar)',
                    opacity: h === 0 && i !== heights.length - 1 ? 0.55 : 1,
                    '--i': i,
                  }}
                  className="anim-wgt-bar min-w-0 flex-1 rounded-[9px]" />
          ))}
        </div>
        <div className="mt-1.5 flex justify-between text-[11.5px] font-semibold text-muted">
          <span>{days.length ? shortDate(days[0].date) : ''}</span>
          <span>Pengeluaran harian</span>
          <span>Hari ini</span>
        </div>
      </Head>

      <div className="mt-3.5 grid grid-cols-2 gap-2.5">
        {chip('wgt-pos', 'Masuk', flow.masuk)}
        {chip('wgt-neg', 'Keluar', flow.keluar)}
      </div>
    </div>
  )
}

export default function CashflowCard({ forecast, onOpen, embedded = false, days, flow, next, paydayDay }) {
  useMasked()
  if (embedded && flow) {
    return <CycleFlow onOpen={forecast?.enough ? onOpen : undefined} days={days} flow={flow} next={next} paydayDay={paydayDay} />
  }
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
