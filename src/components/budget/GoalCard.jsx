import { rupiah } from '../../lib/util/format'
import { targetInfo } from '../../lib/data/groups'
import { goalSaved } from '../../lib/finance/goals'
import { card } from '../../lib/view/ui'
import ProgressBar from '../ui/ProgressBar'
import Icon from '../ui/Icon'
import { EYEBROW } from '../ui/PanelParts'
import { walletLabel } from '../../lib/finance/walletInduk'

/* Ringkasan tujuan tabungan di Ringkasan. Maksimal dua tujuan supaya kartu
   tetap pendek berdampingan dengan kartu anggaran di layar 320 px. Uang tujuan
   adalah jumlah alokasinya (`goal.saved`); tujuan lama yang belum diubah ke
   alokasi masih membaca saldo walletnya. */

const manage = 'flex min-h-11 shrink-0 cursor-pointer items-center rounded-xl px-2 text-[12.5px] font-bold text-brand-600'
const sisihkan = 'flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-line bg-white px-2.5 text-[12px] font-bold text-brand-600'

export default function GoalCard({ goals = [], balances = {}, wallets = [], onOpen, onTransfer, className = '' }) {
  if (goals.length === 0) return null

  const list = goals.slice(0, 2)

  return (
    <section className={card + ' mt-4' + (className ? ' ' + className : '')}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className={EYEBROW}>Tujuan tabungan</div>
          <h2 className="m-0 truncate text-base font-extrabold">Tujuan tabungan</h2>
        </div>
        <button type="button" className={manage} onClick={onOpen}>Kelola</button>
      </div>

      {list.map((goal) => {
        const wallet = goal.account_id ? wallets.find((w) => w.id === goal.account_id) : null
        const balance = goalSaved(goal, balances)
        const target = Number(goal.target_amount) || 0
        const pct = target > 0 ? Math.min(100, (balance / target) * 100) : 0
        const done = target > 0 && balance >= target
        const left = Math.max(0, target - balance)
        const ti = targetInfo(goal, balance)

        return (
          <div key={goal.id} className="mt-3 border-t border-line pt-3">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-bold">{goal.name}</div>
                {wallet?.name && <div className="truncate text-[10.5px] text-muted">{walletLabel(wallet, wallets)}</div>}
              </div>
              <button type="button" className={sisihkan} onClick={() => onTransfer?.(goal)}>
                <Icon name="plus" size={12} />Sisihkan
              </button>
            </div>

            <div className="mt-2"><ProgressBar value={pct} thin /></div>
            <div className="mt-1 flex items-baseline justify-between gap-2 text-[11px]">
              <span className="min-w-0 truncate text-muted">
                {rupiah(balance)} dari {rupiah(target)}
              </span>
              <span className={'shrink-0 whitespace-nowrap font-bold ' + (done ? 'text-pos' : 'text-ink')}>
                {done ? 'Tercapai' : `Sisa ${rupiah(left)}`}
              </span>
            </div>

            {ti && (
              <p className="mb-0 mt-1 truncate text-[11px] text-muted">
                {ti.label}{ti.perMonth > 0 ? ` · ${rupiah(ti.perMonth)}/bulan` : ''}
              </p>
            )}
          </div>
        )
      })}

      {goals.length > list.length && (
        <button type="button" onClick={onOpen}
                className="mt-3 flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-line bg-white text-[12.5px] font-bold text-brand-600">
          Lihat {goals.length} tujuan<Icon name="chevron-right" size={12} />
        </button>
      )}
    </section>
  )
}
