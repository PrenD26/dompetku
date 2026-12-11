import { useState } from 'react'
import SegTabs from '../components/ui/SegTabs'
import KelolaHead, { EmbedContext } from '../components/layout/KelolaHead'
import SiklusTabs from '../components/budget/SiklusTabs'
import TabunganTabs from '../components/budget/TabunganTabs'
import BudgetForm from '../components/budget/BudgetForm'
import CashflowPanel from '../components/budget/CashflowPanel'
import Insights from '../components/budget/Insights'
import SavingsGoals from '../components/budget/SavingsGoals'
import RecurringList from '../components/transaction/RecurringList'
import Bersama from './Bersama'

const TOP = [
  { key: 'anggaran', label: 'Anggaran' },
  { key: 'tabungan', label: 'Tabungan' },
]

/* Menu Rencana (mode navigasi Dock): anggaran dan tabungan LANGSUNG di halamannya, tanpa panel.
   Segmen atas memilih Anggaran | Tabungan; di bawahnya halaman Kelola yang sama dengan panel lama,
   lengkap dengan tab bawaannya (Anggaran, Berulang, Arus kas, Saran / Tujuan, Bersama).
   Pilihan segmen diangkat ke Dashboard (`sub`, `siklus`, `tabungan`) supaya bertahan saat pindah menu.
   `EmbedContext` memberi tahu `KelolaHead` agar tidak memasang header kedua; tombol kembali hanya
   muncul di layar kedua (form, detail), dan back sistem mundur selangkah lewat lapisan riwayatnya.
   `d` = data dan fungsi dari Dashboard (nama sama dengan yang dipakai panel). */
export default function Rencana({ sub, onSub, siklus, onSiklus, tabungan, onTabungan, d }) {
  const { OfflineNote } = d
  /* Detail satu tabungan bersama yang sedang terbuka: `{ name, back }` atau `false` (dilaporkan Bersama). */
  const [bersamaDetail, setBersamaDetail] = useState(false)
  const siklusTabs = <SiklusTabs value={siklus} onChange={onSiklus} insightCount={d.insights?.length ?? 0} />
  const tabunganTabs = <TabunganTabs value={tabungan} onChange={onTabungan} />

  let body
  if (sub === 'anggaran') {
    if (siklus === 'berulang') {
      body = (
        <RecurringList items={d.base.recurring} accounts={d.accounts} allWallets={d.everyWallet}
                       categories={d.base.categories} reload={d.load} tabs={siklusTabs} />
      )
    } else if (siklus === 'arus-kas') {
      body = <CashflowPanel forecast={d.cashflow} tabs={siklusTabs} />
    } else if (siklus === 'saran') {
      body = (
        <Insights insights={d.insights} status={d.status} narasi={d.saranNarasi} safe={d.safe} cycle={d.cycle}
                  tabs={siklusTabs} onAction={d.runInsight} onDismiss={d.dismissInsight} />
      )
    } else {
      body = (
        <BudgetForm userId={d.userId} categories={d.base.categories} budgets={d.base.budgets} spent={d.spent}
                    tabs={siklusTabs} payday={d.base.profile?.payday_day ?? null} online={d.online}
                    onChanged={d.load} onOpenCategories={d.openCategories} />
      )
    }
  } else if (tabungan === 'bersama') {
    body = (
      <div>
        <KelolaHead title={bersamaDetail ? bersamaDetail.name : 'Tabungan'}
                    onBack={bersamaDetail ? bersamaDetail.back : undefined} />
        {!bersamaDetail && tabunganTabs}
        {d.online ? <Bersama userId={d.userId} wallets={d.accounts} onDetail={setBersamaDetail} /> : <OfflineNote />}
      </div>
    )
  } else {
    body = (
      <SavingsGoals userId={d.userId} goals={d.goals} entries={d.base.goalEntries ?? []} wallets={d.accounts}
                    balances={d.balances} tabs={tabunganTabs} onChanged={d.load} />
    )
  }

  return (
    <EmbedContext.Provider value>
      <div data-flat="">
        <SegTabs items={TOP} value={sub} onChange={onSub} role="tablist" label="Bagian Rencana" />
        {body}
      </div>
    </EmbedContext.Provider>
  )
}
