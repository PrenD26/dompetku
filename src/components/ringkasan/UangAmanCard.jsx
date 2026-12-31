import { useState } from 'react'
import { maskedRupiah, rupiah } from '../../lib/util/format'
import { simulatePurchase } from '../../lib/finance/uangAman'

const labelDate = (date) => date ? new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : '—'

export default function UangAmanCard({ plan, masked, cycle }) {
  const [open, setOpen] = useState(false)
  const [price, setPrice] = useState('')
  const fmt = masked ? maskedRupiah : rupiah
  const result = simulatePurchase(plan, price)
  const p = plan.projection
  const points = p.series.length ? [...new Map([p.series[0], ...p.series.filter((x) => x.date === p.lowCycleDate), p.series.at(-1)].map((x) => [x.date, x])).values()] : []
  return (
    <section aria-label="Uang aman dan prediksi saldo" className="wgt mt-4 !rounded-[24px] !p-4">
      <div className="text-[13px] font-semibold text-muted">Uang aman dibelanjakan</div>
      <div className={'mt-1 text-[30px] font-extrabold tabular-nums ' + (plan.free < 0 || (p.series.length && p.lowCycle < 0) ? 'text-neg' : 'text-ink')}>
        {fmt(plan.safe)}
      </div>
      <div className="mt-1 text-[13px] text-muted">Sekitar {fmt(plan.daily)}/hari hingga {labelDate(p.cycleEnd || cycle?.end)}</div>
      <div className="mt-4 flex flex-col gap-2 text-[13px]">
        <div className="flex justify-between gap-2"><span className="text-muted">Saldo wallet non-PayLater</span><strong>{fmt(plan.cash)}</strong></div>
        <div className="flex justify-between gap-2"><span className="text-muted">Tabungan dialokasikan</span><strong>{fmt(plan.reserved)}</strong></div>
        <div className="flex justify-between gap-2"><span className="text-muted">Saldo terendah diperkirakan</span><strong>{fmt(p.series.length ? p.lowCycle : plan.free)}</strong></div>
      </div>
      <div className="mt-4 border-t border-[var(--line)] pt-3">
        <div className="text-[14px] font-bold">Prediksi saldo hingga gajian</div>
        {points.length > 0 && <div className="mt-2 flex flex-col gap-1.5">
          {points.map((x) => <div key={x.date} className="flex justify-between gap-2 text-[13px]"><span className="text-muted">{labelDate(x.date)}</span><strong>{fmt(x.typical)}</strong></div>)}
        </div>}
        <p className="mt-2 text-[12px] text-muted">Perkiraan berdasarkan jadwal, anggaran, dan kebiasaan belanja. Bukan jaminan saldo. {p.notes.includes('tanpa-kebiasaan') ? 'Riwayat belanja belum cukup untuk membaca kebiasaan. ' : ''}{p.notes.includes('tanpa-pemasukan') ? 'Belum ada pemasukan berulang yang diperhitungkan.' : ''}</p>
      </div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-3 w-full rounded-xl bg-[var(--chip)] px-3 py-2.5 text-left text-[14px] font-bold text-ink">{open ? 'Tutup simulasi' : 'Simulasi: mampu beli?'}</button>
      {open && <div className="mt-3">
        <label htmlFor="simulasi-harga" className="text-[13px] font-semibold">Harga barang (Rp)</label>
        <input id="simulasi-harga" type="text" inputMode="numeric" autoComplete="off" value={price ? Number(price).toLocaleString('id-ID') : ''} onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 15))} placeholder="Contoh: 500.000" className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-ink" />
        {result && <div role="status" className="mt-3 text-[13px]">
          <strong className={result.within ? 'text-pos' : 'text-neg'}>{result.within ? 'Masih dalam batas uang aman' : 'Melebihi batas uang aman'}</strong>
          <div className="mt-1">Sisa aman setelah beli: {fmt(result.safe)}</div>
          <div>Perkiraan saldo terendah: {fmt(result.low)}</div>
          <div>Batas baru: {fmt(result.daily)}/hari</div>
          <p className="mt-1 text-muted">Simulasi pembelian tunai sekarang; tidak mencatat transaksi. Pengeluaran yang sudah termasuk anggaran dapat membuat hasil lebih konservatif.</p>
        </div>}
      </div>}
    </section>
  )
}
