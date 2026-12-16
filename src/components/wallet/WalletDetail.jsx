import { useState } from 'react'
import Icon from '../ui/Icon'
import { initialsOf, maskedRupiah, useMasked } from '../../lib/util/format'
import { foldInduk } from '../../lib/finance/wealthGroups'
import Collapse from '../ui/Collapse'
import { KelolaTitle } from '../layout/KelolaFrame'
import { DESK_COL, DESK_SPLIT } from '../layout/Desktop'
import { EmptyNote, GroupCard, ListRow, ShareBar, SummaryCard } from '../ui/DetailParts'

/* Rincian "Total Saldo": semua wallet, dikelompokkan per jenis. Dulu berupa
   daftar polos di lembar bawah dan nominalnya tidak tersamar; sekarang satu
   bahasa dengan rincian kekayaan dan mengikuti tombol mata di hero.

   Wallet berkantong (induk + kantongnya) satu baris dengan total gabungan; ketuk untuk melihat Utama dan
   tiap kantong (docs/kantong.md fase 3). */

const KINDS = [
  ['tunai', 'Tunai'],
  ['bank', 'Bank'],
  ['ewallet', 'E-wallet'],
]

/* Baris wallet berkantong: seperti `ListRow`, tapi bisa dibuka. */
function PocketRow({ item, sub, open, onToggle }) {
  return (
    <div>
      <button type="button" onClick={onToggle} aria-expanded={open}
              className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--chip2)]">
        <span aria-hidden="true"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--chip)] text-[11px] font-extrabold text-brand-600">
          {initialsOf(item.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold">{item.name}</span>
          {sub && <span className="block truncate text-[11.5px] text-muted">{sub}</span>}
        </span>
        <b className="shrink-0 text-right text-[13.5px] tabular-nums">{maskedRupiah(item.amount)}</b>
        <Icon name="chevron-down" size={16} className={'shrink-0 text-muted transition-transform ' + (open ? 'rotate-180' : '')} />
      </button>
      <Collapse open={open} className="bg-[var(--inset)] pl-5 [&>*+*]:border-t [&>*+*]:border-line">
        {item.children.map((c) => <ListRow key={c.id} name={c.name} sub={c.sub} amount={c.amount} />)}
      </Collapse>
    </div>
  )
}

export default function WalletDetail({ total, accounts, onClose }) {
  const masked = useMasked()
  const [open, setOpen] = useState(() => new Set())
  const toggle = (k) => setOpen((s) => {
    const next = new Set(s)
    if (next.has(k)) next.delete(k)
    else next.add(k)
    return next
  })
  const sum = (list) => list.reduce((s, a) => s + a.amount, 0)
  const folded = foldInduk(accounts)
  const groups = KINDS
    .map(([key, label]) => ({ key, label, list: folded.filter((a) => a.kind === key) }))
    .filter((g) => g.list.length > 0)

  return (
    <div>
      <KelolaTitle title="Total Saldo" onClose={onClose} closeIcon={<Icon name="x" size={18} />} />

      <div className={DESK_SPLIT}>
        <div className={DESK_COL}>
          <SummaryCard eyebrow="Semua wallet" value={maskedRupiah(total)}
                       note={accounts.length === 1 ? '1 wallet' : `${accounts.length} wallet`}>
            <ShareBar parts={groups.map((g) => ({ key: g.key, label: g.label, value: sum(g.list) }))} />
          </SummaryCard>
        </div>

        <div className={DESK_COL}>
          {groups.length === 0 && (
            <GroupCard title="Wallet"><EmptyNote>Belum ada wallet.</EmptyNote></GroupCard>
          )}
          {groups.map((g) => (
            <GroupCard key={g.key} title={g.label} total={sum(g.list)}>
              {g.list.map((a) => {
                const share = total > 0 && a.amount > 0 ? Math.round((a.amount / total) * 100) : null
                const shareText = share != null && !masked ? `${share}% dari total` : null
                const sub = [a.sub, shareText].filter(Boolean).join(' \u00B7 ') || undefined
                return a.children ? (
                  <PocketRow key={a.id} item={a} sub={sub} open={open.has(a.id)} onToggle={() => toggle(a.id)} />
                ) : (
                  <ListRow key={a.id} name={a.name} amount={a.amount} sub={sub} />
                )
              })}
            </GroupCard>
          ))}
        </div>
      </div>
    </div>
  )
}
