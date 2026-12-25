import SegTabs from '../components/ui/SegTabs'
import { useIsDesktop } from '../components/layout/OneHeader'
import { EmbedContext } from '../components/layout/KelolaHead'
import Manage from '../components/settings/Manage'
import DebtReceivable from '../components/debt/DebtReceivable'
import { WealthMix } from '../components/wallet/WalletCards'
import { DESK_SEG } from '../components/layout/Desktop'

const SUBS = [
  { key: 'wallet', label: 'Wallet' },
  { key: 'hutang', label: 'Hutang' },
  { key: 'kategori', label: 'Kategori' },
]

/* Menu Kekayaan (HP): wallet, hutang/piutang, dan kategori LANGSUNG di halamannya. Segmen: Wallet | Hutang | Kategori.
   Wallet memuat tumpukan kartu wallet dengan rincian wallet yang di depan (total kekayaan hanya ada di
   Beranda); Hutang = hutang dan piutang (kekayaan bersih = aset + piutang - hutang);
   Kategori = daftar kategori. Investasi sudah punya menu sendiri di bilah bawah.

   Manage hanya terpasang selagi menu ini aktif (`active`): lapisan riwayat dan langganannya tidak boleh
   hidup di latar. `EmbedContext` mencegah header kedua. Pilihan segmen dipegang di sini (`sub`) dan
   diteruskan ke Manage yang menyembunyikan segmennya sendiri. `d` = data dan fungsi dari Dashboard. */
export default function Kekayaan({ sub, onSub, active, onOpen, d }) {
  const openDetail = (e) => onOpen('kekayaan', e.currentTarget)
  /* Di laptop segmennya sudah jadi menu di sidebar. */
  const isDesktop = useIsDesktop()
  return (
    <div data-flat="" className="rise-stagger">
      {!isDesktop && <SegTabs className={'mt-6 lg:mt-4 ' + DESK_SEG} items={SUBS} value={sub} onChange={onSub} role="tablist" label="Bagian Kekayaan" />}

      {active && sub === 'hutang' && (
        <EmbedContext.Provider value>
          <DebtReceivable accounts={d.everyWallet} debts={d.view?.debts ?? []} userId={d.userId} reload={d.load} />
        </EmbedContext.Provider>
      )}

      {active && sub !== 'hutang' && (
        <EmbedContext.Provider value>
          <Manage accounts={d.accounts} archived={d.archived} categories={d.base.categories} userId={d.userId} reload={d.load}
                  txs={d.sortedTxs} trades={d.view?.trades ?? d.base.trades} online={d.online}
                  tab={sub} onTab={onSub} hideTabs cards cardsCtx={d.cardsCtx}
                  onOpenTransactions={d.onOpenTransactions}
                  cardsExtra={<WealthMix saldo={d.saldo} investTotal={d.investTotal} groupNow={d.groupNow} onDetail={openDetail} />} />
        </EmbedContext.Provider>
      )}
    </div>
  )
}
