import { useState } from 'react'
import SegTabs from '../components/ui/SegTabs'
import Icon from '../components/ui/Icon'
import { EmbedContext } from '../components/layout/KelolaHead'
import Manage from '../components/settings/Manage'
import DebtReceivable from '../components/debt/DebtReceivable'
import { maskedRupiah } from '../lib/util/format'

const SUBS = [
  { key: 'wallet', label: 'Wallet' },
  { key: 'investasi', label: 'Investasi' },
  { key: 'hutang', label: 'Hutang' },
]

/* Menu Kekayaan (HP): wallet (dan kategori), investasi, serta hutang dan piutang
   LANGSUNG di halamannya. Segmen: Wallet | Investasi | Hutang. Wallet memuat kartu total kekayaan (ketuk
   = rincian, panel lama) lalu halaman Wallet & kategori; Hutang = halaman Hutang & piutang; Investasi =
   halaman Investasi utuh (`investasi`).

   Wallet dan Hutang hanya terpasang selagi menu ini aktif (`active`): lapisan riwayat dan langganannya
   tidak boleh hidup di latar. Investasi dipasang saat pertama dibuka lalu hanya disembunyikan, supaya
   data pasar tidak dimuat ulang dan filternya tidak hilang. `EmbedContext` mencegah header kedua; tombol
   kembali hanya muncul di layar kedua. `d` = data dan fungsi dari Dashboard. */
export default function Kekayaan({ sub, onSub, active, onOpen, d, investasi }) {
  const [invSeen, setInvSeen] = useState(sub === 'investasi' && active)
  if (active && sub === 'investasi' && !invSeen) setInvSeen(true)
  return (
    <div data-flat="">
      <SegTabs className="mt-6" items={SUBS} value={sub} onChange={onSub} role="tablist" label="Bagian Kekayaan" />

      {active && sub === 'wallet' && (
        <EmbedContext.Provider value>
          <button type="button" onClick={(e) => onOpen('kekayaan', e.currentTarget)} aria-label="Buka rincian kekayaan"
                  className="mt-4 flex w-full cursor-pointer items-center gap-3 overflow-hidden rounded-card border border-line bg-white p-4 text-left">
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-muted">Total kekayaan</span>
              <span className="mt-1 block text-[28px] font-extrabold leading-tight">{maskedRupiah(d.wealthTotal)}</span>
              <span className="mt-1 block text-[12.5px] text-muted">Setelah hutang dan piutang {maskedRupiah(d.net)}</span>
            </span>
            <Icon name="chevron-right" size={18} className="shrink-0 text-muted opacity-70" />
          </button>
          <Manage accounts={d.accounts} archived={d.archived} categories={d.base.categories} reload={d.load}
                  txs={d.sortedTxs} trades={d.base.trades} online={d.online} />
        </EmbedContext.Provider>
      )}

      {active && sub === 'hutang' && (
        <EmbedContext.Provider value>
          <DebtReceivable accounts={d.everyWallet} debts={d.view.debts || []} userId={d.userId} reload={d.load} />
        </EmbedContext.Provider>
      )}

      {invSeen && <div hidden={!active || sub !== 'investasi'} className="mt-4">{investasi}</div>}
    </div>
  )
}
