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
]

/* Menu Keuangan (HP): wallet, hutang/piutang, dan kategori LANGSUNG di halamannya. Segmen: Wallet | Hutang.
   Wallet memuat tumpukan kartu wallet dengan rincian wallet yang di depan (total kekayaan hanya ada di
   Beranda); Hutang = hutang dan piutang (kekayaan bersih = aset + piutang - hutang);
   Kategori ada di Rencana → Semua alat. Aset sudah punya menu sendiri di bilah bawah.

   Manage hanya terpasang selagi menu ini aktif (`active`): lapisan riwayat dan langganannya tidak boleh
   hidup di latar. `EmbedContext` mencegah header kedua. Pilihan segmen dipegang di sini (`sub`) dan
   diteruskan ke Manage yang menyembunyikan segmennya sendiri. `d` = data dan fungsi dari Dashboard. */
export default function Kekayaan({ sub: picked, onSub, active, onOpen, onShared, d }) {
  const openDetail = (e) => onOpen('kekayaan', e.currentTarget)
  /* Di laptop segmennya sudah jadi menu di sidebar. */
  const isDesktop = useIsDesktop()
  /* Kategori di HP pindah ke Rencana → Semua alat; di laptop tetap menu sidebar. */
  const sub = !isDesktop && picked === 'kategori' ? 'wallet' : picked
  return (
    <div data-flat="" className="rise-stagger">
      {!isDesktop && <SegTabs className={'mt-6 lg:mt-4 ' + DESK_SEG} items={SUBS} value={sub} onChange={onSub} role="tablist" label="Bagian Keuangan" />}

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

      {!isDesktop && sub === 'wallet' && (
        <button type="button" onClick={onShared}
                className="mt-3 flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-3 rounded-[24px] border border-line bg-white px-[18px] text-left text-[16px] font-bold">
          Tabungan bersama<span className="text-[14px] text-brand-600">Buka</span>
        </button>
      )}
    </div>
  )
}
