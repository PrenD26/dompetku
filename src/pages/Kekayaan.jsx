import SegTabs from '../components/ui/SegTabs'
import { EmbedContext } from '../components/layout/KelolaHead'
import Manage from '../components/settings/Manage'
import { WealthMix } from '../components/wallet/WalletCards'

const SUBS = [
  { key: 'wallet', label: 'Wallet' },
  { key: 'kategori', label: 'Kategori' },
]

/* Menu Kekayaan (HP): wallet dan kategori LANGSUNG di halamannya. Segmen: Wallet | Kategori.
   Wallet memuat tumpukan kartu wallet dengan rincian wallet yang di depan (total kekayaan hanya ada di
   Beranda); Kategori = daftar kategori. Hutang dan piutang sementara dibuka dari Profil (Pengaturan),
   bukan segmen di sini. Investasi sudah punya menu sendiri di bilah bawah.

   Manage hanya terpasang selagi menu ini aktif (`active`): lapisan riwayat dan langganannya tidak boleh
   hidup di latar. `EmbedContext` mencegah header kedua. Pilihan segmen dipegang di sini (`sub`) dan
   diteruskan ke Manage yang menyembunyikan segmennya sendiri. `d` = data dan fungsi dari Dashboard. */
export default function Kekayaan({ sub, onSub, active, onOpen, d }) {
  const openDetail = (e) => onOpen('kekayaan', e.currentTarget)
  return (
    <div data-flat="">
      <SegTabs className="mt-6" items={SUBS} value={sub} onChange={onSub} role="tablist" label="Bagian Kekayaan" />

      {active && (
        <EmbedContext.Provider value>
          <Manage accounts={d.accounts} archived={d.archived} categories={d.base.categories} reload={d.load}
                  txs={d.sortedTxs} trades={d.base.trades} online={d.online}
                  tab={sub} onTab={onSub} hideTabs cards cardsCtx={d.cardsCtx}
                  cardsExtra={<WealthMix saldo={d.saldo} investTotal={d.investTotal} groupNow={d.groupNow} onDetail={openDetail} />} />
        </EmbedContext.Provider>
      )}
    </div>
  )
}
