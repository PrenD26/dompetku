import { useEffect, useState } from 'react'
import SegTabs from '../components/ui/SegTabs'
import KelolaHead, { EmbedContext } from '../components/layout/KelolaHead'
import BudgetForm, { BudgetAll } from '../components/budget/BudgetForm'
import CashflowPanel from '../components/budget/CashflowPanel'
import Insights from '../components/budget/Insights'
import SavingsGoals from '../components/budget/SavingsGoals'
import RecurringPeek from '../components/budget/RecurringPeek'
import RecurringList from '../components/transaction/RecurringList'
import Modal from '../components/ui/Modal'
import { useViewLayer } from '../lib/view/history'
import { useHeldPanel } from '../lib/view/panel'
import { navTransition } from '../lib/view/vt'
import { cashAccounts } from '../lib/finance/paylater'
import Bersama from './Bersama'
import { DESK_SEG } from '../components/layout/Desktop'

const TOP = [
  { key: 'anggaran', label: 'Anggaran' },
  { key: 'tabungan', label: 'Tabungan' },
]

/* Judul header untuk layar kedua. Disamakan dengan judul yang dipasang halaman
   itu sendiri (`BudgetForm`, `RecurringList`, dst.) supaya judulnya tidak
   tertulis dua kali saat pindah ke submenu. */
const VIEW_TITLES = {
  tujuan: 'Semua tujuan',
  'arus-kas': 'Arus kas',
}

/* Menu Rencana (HP): halaman utama yang ringkas, bukan tumpukan tab.
   Segmen atas memilih Anggaran | Tabungan. Masing-masing berupa kartu: Anggaran = cincin sisa bulan ini, dua kotak
   (terpakai, batas), tiga kategori yang perlu dilihat; Tabungan = total terkumpul dan tiga tujuan. Lalu bagian
   "Lainnya" untuk yang jarang dibuka.
   Semua yang lain membuka layar sendiri (`view`) dengan tombol kembali:
   - 'tujuan'   daftar lengkap tujuan tabungan (buat, ubah, tambah/tarik dana),
   - 'arus-kas'  halaman Kelola yang sama dengan panel di laptop.
   Tabungan bersama bukan layar kedua: daftarnya tampil di halaman Tabungan, di bawah Tujuan; detail satu
   tabungan bersama menggantikan isi halaman itu (Tujuan disembunyikan, bukan dilepas, supaya daftarnya
   tidak dimuat ulang) dan tombol + di atas halaman membuka pilihan tujuan pribadi / bersama / gabung kode.
   Transaksi berulang, "Semua kategori", dan Saran bukan layar kedua: ketiganya terbuka sebagai modal
   (`recurOpen`, `allOpen`, `saranOpen`) di atas halaman utama.
   Layar itu punya satu entri riwayat (kunci `sub`), jadi back sistem kembali ke halaman utama; form dan
   lembar di dalamnya memakai kunci sendiri (`view`, `sheet`, `grup`) dan bersarang di atasnya. `view` sengaja
   state lokal: pindah menu dan kembali selalu mendarat di halaman utama (Dashboard menutup lapisannya dulu).
   Pilihan segmen diangkat ke Dashboard (`sub`) supaya bertahan saat pindah menu.
   `EmbedContext` memberi tahu `KelolaHead` agar tidak memasang header kedua; tombol kembali hanya
   muncul di layar kedua. `d` = data dan fungsi dari Dashboard (nama sama dengan yang dipakai panel).
   Segmen atas diberi jarak `mt-6` dari baris aksi header, sama dengan isi pertama di Ringkasan: bilah header
   memudar sekitar 44-88 px di bawahnya, jadi isi yang mepet akan ikut pudar saat header kecil. */
export default function Rencana({ sub, onSub, onTitle, d }) {
  const { OfflineNote } = d
  const [view, setView] = useState(null)
  /* Isi: 'list' (daftar), 'add' (form baru), atau id jadwal (langsung edit). */
  const [recurOpen, setRecurOpen] = useState(null)
  /* `|| null`: useHeldPanel menganggap `false` sebagai "ada panel" (jendela muncul sendiri dan tak bisa ditutup). */
  const recur = useHeldPanel(recurOpen)
  const closeRecur = () => setRecurOpen(null)
  useViewLayer(!!recurOpen, closeRecur, 'sheet')
  /* Daftar lengkap kategori anggaran: modal, pola yang sama dengan Transaksi berulang. */
  const [allOpen, setAllOpen] = useState(false)
  const all = useHeldPanel(allOpen || null)
  const closeAll = () => setAllOpen(false)
  useViewLayer(allOpen, closeAll, 'sheet')
  /* Saran: modal isi saran saja, bukan layar dengan empat tab. */
  const [saranOpen, setSaranOpen] = useState(false)
  const saran = useHeldPanel(saranOpen || null)
  const closeSaran = () => setSaranOpen(false)
  useViewLayer(saranOpen, closeSaran, 'sheet')
  /* Detail satu tabungan bersama yang sedang terbuka: `{ name, back }` atau `false` (dilaporkan Bersama). */
  const [bersamaDetail, setBersamaDetail] = useState(false)
  /* Permintaan buka lembar Buat/Gabung di Tabungan bersama (dari tombol + halaman Tabungan). */
  const [request, setRequest] = useState(null)
  /* Jumlah tabunganmu di Tabungan bersama (null selagi dimuat): menentukan kartu kosong gabungan. */
  const [groupCount, setGroupCount] = useState(null)

  /* Detail tabungan bersama bisa berganti tanpa pindah layar; nama grupnya
     menjadi judul header. Halaman dilepas (pindah menu) mengembalikan judul ke
     Dashboard supaya menu lain tidak mewarisi judul submenu. */
  useEffect(() => {
    if (!view) onTitle?.(bersamaDetail ? bersamaDetail.name : null)
  }, [view, bersamaDetail, onTitle])
  useEffect(() => () => onTitle?.(null), [onTitle])

  /* Judul header ikut berganti pada commit yang sama dengan isi barunya, jadi
     tidak ada satu frame judul lama di atas halaman baru. Detail tabungan
     bersama diperbarui efek di bawah saat grupnya dibuka. */
  const go = (next) => navTransition(next ? 'push' : 'back', () => {
    setView(next)
    onTitle?.(VIEW_TITLES[next] ?? null)
  })
  const back = () => go(null)
  useViewLayer(!!view, back, 'sub')

  /* Blok Berulang di halaman Anggaran (3 terdekat jatuh tempo); ketuk membuka modal Transaksi berulang. */
  const budgetMore = (
    <RecurringPeek items={d.base.recurring ?? []} categories={d.base.categories ?? []} onOpen={setRecurOpen} />
  )
  /* Perkiraan akhir siklus (arus kas) dan satu saran teratas tampil langsung di halaman Anggaran; ketuk
     membuka rincian (`arus-kas`) atau daftar lengkap (`saran`). */
  const plan = {
    cash: d.cashflow?.enough ? d.cashflow : null,
    insight: d.insights?.[0] ?? null,
    total: d.insights?.length ?? 0,
    onCash: () => go('arus-kas'),
    onRun: d.runInsight,
    onDismiss: d.dismissInsight,
    onSeeAll: () => setSaranOpen(true),
  }
  /* Daftar tabungan bersama tampil langsung di halaman Tabungan (butuh internet). */
  const savingsMore = d.online
    ? <Bersama embed request={request} userId={d.userId} wallets={cashAccounts(d.accounts)} categories={d.base.categories}
               onDetail={setBersamaDetail} onCount={setGroupCount} />
    : <OfflineNote />

  let body
  if (view === 'tujuan') {
    body = (
      <SavingsGoals userId={d.userId} goals={d.goals} entries={d.base.goalEntries ?? []} wallets={d.accounts}
                    balances={d.balances} listTitle="Semua tujuan" onChanged={d.load} onClose={back} />
    )
  } else if (view === 'arus-kas') {
    body = <CashflowPanel forecast={d.cashflow} onClose={back} />
  } else if (sub === 'anggaran') {
    body = (
      <BudgetForm home userId={d.userId} categories={d.base.categories} budgets={d.budgets} spent={d.spent}
                  cycle={d.cycle} payday={d.base.profile?.payday_day ?? null} online={d.online}
                  more={budgetMore} plan={plan} onSeeAll={() => setAllOpen(true)}
                  onChanged={d.load} onOpenCategories={d.openCategories} />
    )
  } else {
    body = (
      <>
        {bersamaDetail && <KelolaHead title={bersamaDetail.name} onBack={bersamaDetail.back} />}
        <SavingsGoals home userId={d.userId} goals={d.goals} entries={d.base.goalEntries ?? []} wallets={d.accounts}
                      balances={d.balances} more={savingsMore} focusMore={!!bersamaDetail}
                      sharedCount={d.online ? groupCount : 0}
                      onAddShared={d.online ? (type) => setRequest({ type, n: Date.now() }) : undefined}
                      onSeeAll={() => go('tujuan')} onChanged={d.load} />
      </>
    )
  }

  return (
    <EmbedContext.Provider value>
      <div data-flat="">
        {!view && !bersamaDetail && <SegTabs className={'mt-6 lg:mt-4 ' + DESK_SEG} items={TOP} value={sub} onChange={onSub} role="tablist" label="Bagian Rencana" />}
        {body}
      </div>
      {recur.mounted && (
        <Modal closing={recur.closing} label="Transaksi berulang" onClose={closeRecur} smooth>
          <RecurringList modal key={recur.data} start={recur.data} items={d.base.recurring} accounts={d.accounts} allWallets={d.everyWallet}
                         categories={d.base.categories} reload={d.load} onClose={closeRecur} />
        </Modal>
      )}
      {all.mounted && (
        <Modal closing={all.closing} label="Semua kategori" onClose={closeAll} smooth>
          <BudgetAll userId={d.userId} categories={d.base.categories} budgets={d.budgets} spent={d.spent}
                     payday={d.base.profile?.payday_day ?? null} online={d.online}
                     onChanged={d.load} onOpenCategories={d.openCategories} onClose={closeAll} />
        </Modal>
      )}
      {saran.mounted && (
        <Modal closing={saran.closing} label="Saran" onClose={closeSaran}>
          <Insights insights={d.insights} status={d.status} narasi={d.saranNarasi} safe={d.safe} cycle={d.cycle}
                    onAction={d.runInsight} onDismiss={d.dismissInsight} onClose={closeSaran} />
        </Modal>
      )}
    </EmbedContext.Provider>
  )
}
