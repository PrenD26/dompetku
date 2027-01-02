import { useState } from 'react'
import { createPortal } from 'react-dom'
import { maskedRingkas, maskedRupiah, useMasked } from '../../lib/util/format'
import { simulatePurchase } from '../../lib/finance/uangAman'
import { BottomSheet } from '../wallet/WalletSheets'
import { useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'

/* Dua widget setengah baris: "Uang aman" dan "Sampai gajian". Keduanya membuka lembar rincian yang sama
   (hitungan, grafik, dan simulasi beli). */
const TILE = 'wgt flex h-[184px] w-full min-w-0 cursor-pointer flex-col justify-between text-left'
const RC = 2 * Math.PI * 40
const labelDate = (date) => date ? new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : '—'
const isShort = (plan) => plan.free < 0 || (plan.projection.series.length > 0 && plan.projection.lowCycle < 0)
const lowest = (plan) => (plan.projection.series.length ? plan.projection.lowCycle : plan.free)

function Chart({ series, height }) {
  if (series.length < 2) return <span className="block text-center text-[12px] text-muted" style={{ height }}>Belum cukup data</span>
  const vals = series.map((x) => x.typical)
  const min = Math.min(...vals)
  const span = Math.max(...vals) - min || 1
  const xy = vals.map((v, i) => [(i / (vals.length - 1)) * 300, 8 + (1 - (v - min) / span) * 74])
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  return (
    <svg viewBox="0 0 300 90" preserveAspectRatio="none" aria-hidden="true" className="block w-full" style={{ height }}>
      <path d={`${line} L300 90 L0 90 Z`} fill="var(--color-brand-500)" opacity="0.12" />
      <path d={line} fill="none" stroke="var(--color-brand-500)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function useSheet() {
  const [open, setOpen] = useState(false)
  const held = useHeldPanel(open ? { open } : null)
  useViewLayer(open, () => setOpen(false), 'sheet')
  return { held, show: () => setOpen(true), close: () => setOpen(false) }
}

const Row = ({ label, value }) => (
  <div className="flex justify-between gap-2"><span className="text-muted">{label}</span><strong className="tabular-nums">{value}</strong></div>
)

function Detail({ plan, closing, onClose }) {
  const [price, setPrice] = useState('')
  const fmt = maskedRupiah
  const result = simulatePurchase(plan, price)
  const p = plan.projection
  return createPortal(
    <BottomSheet label="Uang aman dan prediksi saldo" onClose={onClose} closing={closing}>
      <div className="text-[13px] font-semibold text-muted">Uang aman dibelanjakan</div>
      <div className={'text-[30px] font-extrabold tabular-nums ' + (isShort(plan) ? 'text-neg' : '')}>{fmt(plan.safe)}</div>
      <div className="text-[13px] text-muted">Sekitar {fmt(plan.daily)}/hari hingga {labelDate(p.cycleEnd)}</div>
      <div className="mt-3 flex flex-col gap-2 text-[13px]">
        <Row label="Saldo wallet non-PayLater" value={fmt(plan.cash)} />
        <Row label="Tabungan dialokasikan" value={fmt(plan.reserved)} />
        <Row label="Saldo terendah diperkirakan" value={fmt(lowest(plan))} />
      </div>
      <div className="mt-4 text-[14px] font-bold">Prediksi saldo hingga gajian</div>
      <div className="mt-2"><Chart series={p.series} height={110} /></div>
      {p.series.length > 1 && (
        <div className="flex justify-between text-[12px] text-muted"><span>{labelDate(p.series[0].date)}</span><span>{labelDate(p.series.at(-1).date)}</span></div>
      )}
      <p className="mt-2 text-[12px] text-muted">Perkiraan berdasarkan jadwal, anggaran, dan kebiasaan belanja. Bukan jaminan saldo. {p.notes.includes('tanpa-kebiasaan') ? 'Riwayat belanja belum cukup untuk membaca kebiasaan. ' : ''}{p.notes.includes('tanpa-pemasukan') ? 'Belum ada pemasukan berulang yang diperhitungkan.' : ''}</p>
      <label htmlFor="simulasi-harga" className="mt-3 block text-[14px] font-bold">Mampu beli?</label>
      <input id="simulasi-harga" type="text" inputMode="numeric" autoComplete="off" value={price ? Number(price).toLocaleString('id-ID') : ''} onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 15))} placeholder="Harga barang, contoh 500.000" className="mt-2 w-full rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-3 text-ink" />
      {result && <div role="status" className="mt-3 text-[13px]">
        <strong className={result.within ? 'text-pos' : 'text-neg'}>{result.within ? 'Masih dalam batas uang aman' : 'Melebihi batas uang aman'}</strong>
        <div className="mt-1">Sisa aman setelah beli: {fmt(result.safe)}</div>
        <div>Perkiraan saldo terendah: {fmt(result.low)}</div>
        <div>Batas baru: {fmt(result.daily)}/hari</div>
        <p className="mt-1 text-muted">Simulasi pembelian tunai sekarang; tidak mencatat transaksi.</p>
      </div>}
    </BottomSheet>,
    document.body,
  )
}

export function UangAmanTile({ plan }) {
  useMasked()
  const sheet = useSheet()
  const bad = isShort(plan)
  const part = plan.cash > 0 ? Math.max(0, Math.min(1, plan.safe / plan.cash)) : 0
  return (
    <>
      <button type="button" onClick={sheet.show} className={TILE}
              aria-label={`Uang aman dibelanjakan ${maskedRupiah(plan.safe)}, sekitar ${maskedRupiah(plan.daily)} per hari. Buka rincian`}>
        <span className="text-[13px] font-semibold text-muted">Uang aman</span>
        <svg viewBox="0 0 100 100" aria-hidden="true" className="mx-auto h-[78px] w-[78px]">
          <circle cx="50" cy="50" r="40" fill="none" strokeWidth="13" stroke="var(--chip)" />
          {part > 0 && <circle cx="50" cy="50" r="40" fill="none" strokeWidth="13" strokeLinecap="round" stroke="var(--color-brand-500)" strokeDasharray={`${part * RC} ${RC}`} transform="rotate(-90 50 50)" />}
        </svg>
        <span className="block min-w-0">
          <span className={'block truncate text-[19px] font-extrabold tabular-nums ' + (bad ? 'text-neg' : '')}>{maskedRingkas(plan.safe)}</span>
          <span className="block truncate text-[12px] font-medium text-muted">{maskedRingkas(plan.daily)}/hari</span>
        </span>
      </button>
      {sheet.held.mounted && <Detail plan={plan} closing={sheet.held.closing} onClose={sheet.close} />}
    </>
  )
}

export function PrediksiTile({ plan }) {
  useMasked()
  const sheet = useSheet()
  const p = plan.projection
  return (
    <>
      <button type="button" onClick={sheet.show} className={TILE}
              aria-label={`Prediksi saldo hingga gajian, terendah ${maskedRupiah(lowest(plan))}. Buka rincian`}>
        <span className="text-[13px] font-semibold text-muted">Sampai gajian</span>
        <Chart series={p.series} height={70} />
        <span className="block min-w-0">
          <span className={'block truncate text-[19px] font-extrabold tabular-nums ' + (lowest(plan) < 0 ? 'text-neg' : '')}>{maskedRingkas(lowest(plan))}</span>
          <span className="block truncate text-[12px] font-medium text-muted">terendah{p.lowCycleDate ? ` · ${labelDate(p.lowCycleDate)}` : ''}</span>
        </span>
      </button>
      {sheet.held.mounted && <Detail plan={plan} closing={sheet.held.closing} onClose={sheet.close} />}
    </>
  )
}
