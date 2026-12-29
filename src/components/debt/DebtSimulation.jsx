import { useMemo, useState } from 'react'
import Icon from '../ui/Icon'
import MoneyInput from '../ui/MoneyInput'
import { KCARD } from '../layout/KelolaHead'
import { rupiah } from '../../lib/util/format'
import { addMonthsTo, dueLabel, today } from '../../lib/finance/debts'
import { cicilanMinimum, hutangAktif, simulasiPelunasan } from '../../lib/finance/simulasiUtang'

/* Lembar simulasi pelunasan hutang: bandingkan avalanche dan snowball dengan
   cicilan yang sudah tercatat plus tambahan per bulan. */

const STRATEGI = [
  { key: 'avalanche', label: 'Avalanche', desc: 'Bunga tertinggi dulu' },
  { key: 'snowball', label: 'Snowball', desc: 'Saldo terkecil dulu' },
]

const durasi = (bulan) => {
  if (bulan == null) return 'Belum lunas'
  if (bulan <= 0) return 'Lunas'
  const tahun = Math.floor(bulan / 12)
  const sisa = bulan % 12
  if (!tahun) return `${bulan} bulan`
  return `${tahun} tahun${sisa ? ` ${sisa} bulan` : ''}`
}

export default function DebtSimulation({ debts = [], onClose }) {
  const [now] = useState(() => new Date())
  const [tambahan, setTambahan] = useState('')
  const [strategy, setStrategy] = useState('avalanche')

  const aktif = useMemo(() => hutangAktif(debts, now), [debts, now])
  const minBulanan = useMemo(() => cicilanMinimum(debts, now), [debts, now])
  const extra = Number(tambahan) || 0
  const bayarBulanan = minBulanan + extra

  const hasil = useMemo(() => {
    if (aktif.length === 0) return null
    return {
      avalanche: simulasiPelunasan(debts, { extra, strategy: 'avalanche', now }),
      snowball: simulasiPelunasan(debts, { extra, strategy: 'snowball', now }),
    }
  }, [aktif.length, debts, extra, now])

  const pilihan = STRATEGI.find((s) => s.key === strategy) ?? STRATEGI[0]
  const cur = hasil?.[strategy]
  const lain = hasil?.[strategy === 'avalanche' ? 'snowball' : 'avalanche']
  const beda = cur && lain && cur.bulan != null && lain.bulan != null ? lain.bunga - cur.bunga : null

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h3 className="m-0 min-w-0 flex-1 truncate text-[22px] font-extrabold tracking-tight">Simulasi pelunasan</h3>
        <button type="button" onClick={onClose} aria-label="Tutup"
                className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--inset)] text-ink">
          <Icon name="x" size={18} />
        </button>
      </div>

      <p className="mb-0 mt-2 text-[13.5px] leading-snug text-muted">
        Pakai cicilan yang tercatat. Tambahan diarahkan ke satu hutang sampai lunas, lalu pindah ke berikutnya.
      </p>

      {aktif.length === 0 ? (
        <p className={KCARD + ' mt-4 p-5 text-center text-[14px] text-muted'}>Belum ada hutang aktif.</p>
      ) : (
        <>
          <div className="mt-4">
            <label htmlFor="debt-extra" className="mb-1.5 block text-[13px] font-semibold text-muted">Tambahan bayar per bulan</label>
            <MoneyInput id="debt-extra" value={tambahan} onChange={setTambahan} placeholder="0" />
            <p className="mb-0 mt-2 text-[13px] leading-snug text-muted">
              Cicilan tercatat {rupiah(minBulanan)} per bulan · total bayar {rupiah(bayarBulanan)} per bulan.
            </p>
          </div>

          <div className={KCARD + ' mt-3 flex items-center justify-between gap-3 p-4'}>
            <span className="text-[13px] font-semibold text-muted">Total sisa hutang</span>
            <span className="text-[20px] font-extrabold tabular-nums">{rupiah(hasil?.total ?? 0)}</span>
          </div>

          {bayarBulanan <= 0 ? (
            <p className={KCARD + ' mt-3 p-4 text-center text-[14px] text-muted'}>
              Isi tambahan per bulan untuk mulai menghitung.
            </p>
          ) : (
            <>
              <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Strategi pelunasan">
                {STRATEGI.map((s) => {
                  const r = hasil[s.key]
                  const on = strategy === s.key
                  return (
                    <button key={s.key} type="button" aria-pressed={on} onClick={() => setStrategy(s.key)}
                            className={'cursor-pointer rounded-card border p-3 text-left ' + (on ? 'border-brand-400 bg-[var(--chip2)]' : 'border-line bg-white')}>
                      <span className="block text-[13.5px] font-extrabold">{s.label}</span>
                      <span className="mt-0.5 block text-[12px] leading-snug text-muted">{s.desc}</span>
                      <span className="mt-2 block text-[18px] font-extrabold leading-tight tabular-nums">{durasi(r.bulan)}</span>
                      <span className="mt-0.5 block text-[12px] text-muted">Bunga {rupiah(r.bunga)}</span>
                    </button>
                  )
                })}
              </div>

              {beda != null && beda !== 0 && (
                <p className="mb-0 mt-2 px-2 text-[13px] leading-snug text-muted">
                  {beda > 0 ? `Hemat ${rupiah(beda)} bunga` : `Bunga ${rupiah(-beda)} lebih besar`} dibanding {lain.label}.
                </p>
              )}

              <div className="mb-2 mt-4 px-2 text-[13px] font-semibold text-muted">Urutan {pilihan.label.toLowerCase()}</div>
              <div className={KCARD}>
                {cur.urutan.map((d, i) => (
                  <div key={d.id ?? i} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
                    <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--chip)] text-[13px] font-extrabold text-brand-600">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-bold leading-tight">{d.nama}</span>
                      <span className="mt-0.5 block text-[12.5px] text-muted">
                        {d.rate > 0 ? `Bunga ${d.rate}% per bulan` : 'Tanpa bunga'} · {rupiah(d.awal)}
                      </span>
                    </span>
                    <span className={'shrink-0 text-right text-[12.5px] font-semibold ' + (d.bulan == null ? 'text-neg' : 'text-muted')}>
                      {d.bulan == null ? 'Belum lunas' : `Bulan ke-${d.bulan}`}
                    </span>
                  </div>
                ))}
              </div>

              <p role="status" className="mb-0 mt-3 text-[13px] leading-snug text-muted">
                {cur.bulan != null
                  ? `Perkiraan lunas ${dueLabel(addMonthsTo(today(now), cur.bulan))} · total dibayar ${rupiah(cur.dibayar)}.`
                  : `Dengan pembayaran ini sebagian hutang belum lunas. Sisa ${rupiah(cur.sisa)}.`}
              </p>
            </>
          )}
        </>
      )}

      <button type="button" onClick={onClose}
              className="mt-4 min-h-12 w-full cursor-pointer rounded-full bg-[var(--chip)] px-5 text-[14px] font-bold text-brand-600">
        Tutup
      </button>
    </div>
  )
}
