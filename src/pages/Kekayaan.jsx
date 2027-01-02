import UnderlineTabs from '../components/ui/UnderlineTabs'
import TabMenempel from '../components/ui/TabMenempel'
import { useIsDesktop } from '../components/layout/OneHeader'
import { EmbedContext } from '../components/layout/KelolaHead'
import Manage from '../components/settings/Manage'
import DebtReceivable from '../components/debt/DebtReceivable'
import { WealthMix } from '../components/wallet/WalletCards'

/* Menu Aset (HP): wallet dan hutang/piutang LANGSUNG di halamannya. Segmen: Wallet | Hutang.
   Wallet memuat tumpukan kartu wallet dengan rincian wallet yang di depan (total kekayaan hanya ada di
   Beranda); Hutang = hutang dan piutang (kekayaan bersih = aset + piutang - hutang);
   Kategori ada di Semua fitur (tombol di kolom Cari). Investasi punya menu sendiri di bilah bawah.
   Tabungan bersama hanya ada di Rencana → Tabungan.

   Manage hanya terpasang selagi menu ini aktif (`active`): lapisan riwayat dan langganannya tidak boleh
   hidup di latar. `EmbedContext` mencegah header kedua. Pilihan segmen dipegang di sini (`sub`) dan
   diteruskan ke Manage yang menyembunyikan segmennya sendiri. `d` = data dan fungsi dari Dashboard. */
export default function Kekayaan({ sub: picked, onSub, active, onOpen, d }) {
  const openDetail = (e) => onOpen('kekayaan', e.currentTarget)
  /* Di laptop segmennya sudah jadi menu di sidebar. */
  const isDesktop = useIsDesktop()
  /* Kategori di HP pindah ke Semua fitur; di laptop tetap menu sidebar. */
  const sub = !isDesktop && picked === 'kategori' ? 'wallet' : picked
  const debtCount = (d.view?.debts ?? []).filter((x) => x.status !== 'paid').length
  return (
    <div data-flat="" className="rise-stagger">
      {!isDesktop && (
        <TabMenempel>
          <UnderlineTabs label="Bagian Aset" value={sub} onChange={onSub}
                         items={[{ key: 'wallet', label: 'Wallet' }, { key: 'hutang', label: 'Hutang', count: debtCount }]} />
        </TabMenempel>
      )}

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
