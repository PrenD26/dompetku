import { useState } from 'react'
import SegTabs from '../components/ui/SegTabs'
import Icon from '../components/ui/Icon'
import { EmbedContext } from '../components/layout/KelolaHead'
import Manage from '../components/settings/Manage'
import DebtReceivable from '../components/debt/DebtReceivable'
import { WealthMix } from '../components/wallet/WalletCards'
import { maskedRupiah, rupiah, setMasked, useMasked } from '../lib/util/format'
import { fitFontSize } from '../lib/util/fit'

const SUBS = [
  { key: 'wallet', label: 'Wallet' },
  { key: 'investasi', label: 'Investasi' },
  { key: 'hutang', label: 'Hutang' },
]

/* Menu Kekayaan (HP): wallet (dan kategori), investasi, serta hutang dan piutang
   LANGSUNG di halamannya. Segmen: Wallet | Investasi | Hutang. Wallet memuat kartu total kekayaan (ketuk
   = rincian, panel lama) lalu halaman Wallet & kategori (wallet sebagai kartu geser + komposisi); Hutang = halaman Hutang & piutang; Investasi =
   halaman Investasi utuh (`investasi`).

   Wallet dan Hutang hanya terpasang selagi menu ini aktif (`active`): lapisan riwayat dan langganannya
   tidak boleh hidup di latar. Investasi dipasang saat pertama dibuka lalu hanya disembunyikan, supaya
   data pasar tidak dimuat ulang dan filternya tidak hilang. `EmbedContext` mencegah header kedua; tombol
   kembali hanya muncul di layar kedua. `d` = data dan fungsi dari Dashboard. */
export default function Kekayaan({ sub, onSub, active, onOpen, d, investasi }) {
  const [invSeen, setInvSeen] = useState(sub === 'investasi' && active)
  if (active && sub === 'investasi' && !invSeen) setInvSeen(true)
  const masked = useMasked()
  const openDetail = (e) => onOpen('kekayaan', e.currentTarget)
  /* Selisih total kekayaan dibanding hari sebelumnya (dua titik terakhir seri harian). */
  const series = d.wealthSeries || []
  const last = series.length - 1
  const delta = last > 0 && series[last - 1].val !== 0
    ? ((diff) => ({ diff, pct: (diff / Math.abs(series[last - 1].val)) * 100, up: diff >= 0 }))(series[last].val - series[last - 1].val)
    : null
  return (
    <div data-flat="">
      <SegTabs className="mt-6" items={SUBS} value={sub} onChange={onSub} role="tablist" label="Bagian Kekayaan" />

      {active && sub === 'wallet' && (
        <EmbedContext.Provider value>
          <div className="mt-5 px-2 [container-type:inline-size]">
            <div className="flex items-center gap-1.5">
              <span className="text-[13px] font-semibold text-muted">Total kekayaan</span>
              <button type="button" onClick={() => setMasked(!masked)} aria-pressed={masked}
                      aria-label={masked ? 'Tampilkan angka kartu' : 'Sembunyikan angka kartu'}
                      className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-brand-100 hover:text-brand-600">
                <Icon name={masked ? 'eye-off' : 'eye'} size={16} />
              </button>
              <button type="button" onClick={openDetail}
                      className="ml-auto inline-flex shrink-0 cursor-pointer items-center gap-0.5 rounded-full py-1 pl-2 pr-1 text-[12px] font-bold text-muted transition-colors hover:text-brand-600">
                Rincian
                <Icon name="chevron-right" size={14} />
              </button>
            </div>
            <button type="button" onClick={openDetail} aria-label="Buka rincian kekayaan"
                    style={{ fontSize: fitFontSize(maskedRupiah(d.wealthTotal), { max: 'var(--wmax)' }) }}
                    className="mt-1 block w-full cursor-pointer text-left font-extrabold leading-tight tracking-tight tabular-nums [--wmax:40px]">
              {maskedRupiah(d.wealthTotal)}
            </button>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              {delta && (
                <span aria-hidden={masked || undefined}
                      className={'inline-flex max-w-full items-center gap-1 rounded-full px-2 py-[3px] text-[11px] font-bold ' + (delta.up ? 'bg-[var(--ok-bg)] text-pos' : 'bg-[var(--alert-bg)] text-neg') + (masked ? ' invisible' : '')}>
                  <Icon name="trend" size={12} className={delta.up ? '' : 'rotate-180'} />
                  {delta.up ? '+' : ''}{rupiah(Math.abs(delta.diff))} ({delta.up ? '+' : ''}{delta.pct.toFixed(1)}%)
                </span>
              )}
              <span className="text-[12.5px] text-muted">Setelah hutang dan piutang {maskedRupiah(d.net)}</span>
            </div>
          </div>
          <Manage accounts={d.accounts} archived={d.archived} categories={d.base.categories} reload={d.load}
                  txs={d.sortedTxs} trades={d.base.trades} online={d.online}
                  cards cardsExtra={<WealthMix saldo={d.saldo} investTotal={d.investTotal} groupNow={d.groupNow} onDetail={openDetail} />} />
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
