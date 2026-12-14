import { useState } from 'react'
import { rupiah, WALLET_KIND } from '../../lib/util/format'
import { groupByInduk, kantongName } from '../../lib/finance/walletInduk'
import { shownAmount } from '../../lib/finance/paylater'
import Collapse from '../ui/Collapse'
import Icon from '../ui/Icon'

/* Daftar wallet di dashboard (desktop). Wallet berkantong tampil sebagai satu baris berisi total gabungan dan
   bisa dibuka untuk melihat Utama dan tiap kantong (docs/kantong.md fase 3). Wallet biasa tampil seperti dulu. */
const Avatar = ({ name }) => (
  <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-600">
    {String(name ?? '')[0]?.toUpperCase()}
  </span>
)

export default function DashWallets({ accounts }) {
  const [open, setOpen] = useState(() => new Set())
  const toggle = (k) => setOpen((s) => {
    const next = new Set(s)
    if (next.has(k)) next.delete(k)
    else next.add(k)
    return next
  })
  const line = (a, label, sub) => (
    <div key={a.id} className="flex items-center justify-between border-t border-line py-3">
      <div className="flex items-center gap-3">
        <Avatar name={label} />
        <div>
          <div className="text-sm font-bold">{label}</div>
          <div className="text-xs text-muted">{sub}</div>
        </div>
      </div>
      <b>{rupiah(shownAmount(a))}</b>
    </div>
  )
  return groupByInduk(accounts).map((e) => (e.type === 'wallet' ? line(e.wallet, e.wallet.name, WALLET_KIND[e.wallet.kind]) : (
    <div key={'induk-' + e.key}>
      <button type="button" onClick={() => toggle(e.key)} aria-expanded={open.has(e.key)}
              className="flex w-full cursor-pointer items-center justify-between border-t border-line py-3 text-left">
        <span className="flex items-center gap-3">
          <Avatar name={e.name} />
          <span>
            <span className="block text-sm font-bold">{e.name}</span>
            <span className="block text-xs text-muted">{e.items.length} kantong</span>
          </span>
        </span>
        <span className="flex items-center gap-2">
          <b>{rupiah(e.total)}</b>
          <Icon name="chevron-down" size={16}
                className={'shrink-0 text-muted transition-transform ' + (open.has(e.key) ? 'rotate-180' : '')} />
        </span>
      </button>
      <Collapse open={open.has(e.key)} className="pl-6">
        {e.items.map((a) => line(a, kantongName(a, e.name), e.main?.id === a.id ? 'Utama' : 'Kantong'))}
      </Collapse>
    </div>
  )))
}
