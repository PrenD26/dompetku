import { goalSaved } from '../../lib/finance/goals'
import WidgetBadge from '../ringkasan/WidgetBadge'
import { featuredGoals, gaugeDash } from '../../lib/finance/tile'
import { maskedRingkas, maskedRupiah, useMasked } from '../../lib/util/format'
import Icon from '../ui/Icon'

/* Widget Tujuan tabungan di Ringkasan (gaya One UI, docs/redesign-ringkasan.md): tile tint hijau.
   Uang tujuan adalah jumlah alokasinya (`goal.saved`); tujuan lama yang belum diubah ke alokasi masih
   membaca saldo walletnya (`goalSaved`).

   - `size` 'half' (bawaan): SATU tujuan, pengukur setengah lingkaran. Tujuannya pilihan pengguna
     (`tujuanId`); tanpa pilihan, yang belum tercapai dan paling dekat selesai (`featuredGoals`).
     Setengah yang sendirian tampil selebar baris: pengukur di kiri, nama dan jumlah di kanan
     (container query, bukan lebar layar).
   - `size` 'full': sampai tiga tujuan, tiap tujuan satu baris dengan bilah progres.

   Kartunya bukan satu tombol: ketuk badan kartu membuka panel Tujuan (tombol yang menutupi kartu),
   sedangkan tombol + (Sisihkan) adalah tombol tersendiri di atasnya. Tombol di dalam tombol tidak sah. */

const sisihkan = 'pointer-events-auto absolute z-10 grid h-11 w-11 cursor-pointer place-items-center rounded-full'
const noRp = (s) => s.replace(/^Rp\u00A0/, '')

function Plus({ goal, onTransfer, className }) {
  return (
    <button type="button" aria-label={`Sisihkan ke ${goal.name}`} onClick={() => onTransfer?.(goal)}
            className={sisihkan + ' ' + className}>
      <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--surface)] text-pos">
        <Icon name="plus" size={16} />
      </span>
    </button>
  )
}

export default function GoalCard({ goals = [], balances = {}, tujuanId = null, size = 'half', onOpen, onTransfer }) {
  useMasked()
  const wide = size === 'full'
  const rows = featuredGoals(goals, (g) => goalSaved(g, balances), tujuanId, wide ? 3 : 1)
  if (rows.length === 0) return null

  const cover = (label) => (
    <button type="button" onClick={onOpen} aria-label={label} className="absolute inset-0 cursor-pointer rounded-[inherit]" />
  )

  if (wide) {
    return (
      <section className="wgt wgt-wide wgt-pos relative min-h-[172px] w-full min-w-0 text-left">
        {cover('Buka tujuan tabungan')}
        <div className="pointer-events-none relative">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-muted"><WidgetBadge name="bersama" />Tujuan tabungan</span>
            {goals.length > rows.length && (
              <span className="text-[12px] font-bold text-muted">{goals.length} tujuan</span>
            )}
          </div>
          {rows.map(({ goal, saved, target, pct, done }) => (
            <div key={goal.id} className="relative mt-3 pr-11">
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate text-[14px] font-bold">{goal.name}</span>
                <span className="shrink-0 text-[15px] font-extrabold tabular-nums">{Math.round(pct)}%</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--surface)]">
                <div className="h-full rounded-full bg-pos" style={{ width: pct + '%' }} />
              </div>
              <div className="mt-1 truncate text-[12.5px] font-medium text-muted">
                {done ? 'Tercapai · ' : ''}{maskedRingkas(saved)} dari {noRp(maskedRingkas(target))}
              </div>
              <Plus goal={goal} onTransfer={onTransfer} className="right-[-8px] top-0" />
            </div>
          ))}
        </div>
      </section>
    )
  }

  const { goal, saved, target, pct, done } = rows[0]
  return (
    <section className="wgt wgt-pos @container relative flex h-[184px] w-full min-w-0 flex-col text-left">
      {cover(`Tujuan ${goal.name}, ${Math.round(pct)} persen, ${maskedRupiah(saved)} dari ${maskedRupiah(target)}. Buka tujuan tabungan`)}
      <div className="pointer-events-none relative flex min-h-0 flex-1 flex-col">
        <span className="truncate pr-9 text-[13px] font-semibold text-muted">Tujuan tabungan</span>
        <div className="mt-2 flex min-h-0 flex-1 flex-col @min-[17rem]:flex-row @min-[17rem]:items-center @min-[17rem]:gap-5">
          <svg viewBox="0 0 120 70" role="img" aria-label={`${goal.name} ${Math.round(pct)} persen`}
               className="h-[70px] w-full shrink-0 @min-[17rem]:w-[150px]">
            <g className="anim-wgt-breathe">
              <path d="M12 62 A48 48 0 0 1 108 62" fill="none" strokeWidth="13" strokeLinecap="round" className="gauge-track" />
              {pct > 0 && (
                <path d="M12 62 A48 48 0 0 1 108 62" fill="none" strokeWidth="13" strokeLinecap="round" className="gauge-fill anim-wgt-gauge"
                      strokeDasharray={gaugeDash(pct)} />
              )}
            </g>
            <text x="60" y="60" textAnchor="middle" fontSize="22" fontWeight="800" style={{ fill: 'var(--ink)' }}>{Math.round(pct)}%</text>
          </svg>
          <div className="mt-auto min-w-0 @min-[17rem]:mt-0">
            <div className="truncate text-[14px] font-bold">{goal.name}</div>
            <div className="truncate text-[12.5px] font-medium text-muted">
              {done ? 'Tercapai · ' + maskedRingkas(target) : `${maskedRingkas(saved)} dari ${noRp(maskedRingkas(target))}`}
            </div>
          </div>
        </div>
      </div>
      <Plus goal={goal} onTransfer={onTransfer} className="right-1 top-1" />
    </section>
  )
}
