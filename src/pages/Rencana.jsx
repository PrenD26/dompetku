import { useEffect, useMemo, useRef, useState } from 'react'
import UnderlineTabs from '../components/ui/UnderlineTabs'
import Icon from '../components/ui/Icon'
import { useIsDesktop } from '../components/layout/OneHeader'
import KelolaHead, { EmbedContext } from '../components/layout/KelolaHead'
import BudgetForm, { BudgetAll } from '../components/budget/BudgetForm'
import CashflowPanel from '../components/budget/CashflowPanel'
import Insights from '../components/budget/Insights'
import SavingsGoals from '../components/budget/SavingsGoals'
import PosTahunan from '../components/budget/PosTahunan'
import InginSheet from '../components/budget/InginSheet'
import ProyeksiSheet from '../components/budget/ProyeksiSheet'
import ZakatSheet from '../components/budget/ZakatSheet'
import RecurringList from '../components/transaction/RecurringList'
import { hargaNaik } from '../lib/finance/recurring'
import Modal from '../components/ui/Modal'
import { useViewLayer } from '../lib/view/history'
import { useHeldPanel } from '../lib/view/panel'
import { navTransition } from '../lib/view/vt'
import { gerakMs } from '../lib/view/gerak'
import { cashAccounts } from '../lib/finance/paylater'
import Bersama from './Bersama'
import RutinPanel from '../components/budget/RutinPanel'
import TujuanChips from '../components/budget/TujuanChips'
import PengaturanRencana from '../components/budget/PengaturanRencana'
import TripPanel from '../components/perjalanan/TripPanel'
import HargaBarang from '../components/harga/HargaBarang'
import LabelAcara from '../components/label/LabelAcara'
import CekKesehatan from '../components/kesehatan/CekKesehatan'
import TargetTahun from '../components/kesehatan/TargetTahun'
import { BeliSheet, RekapSheet } from '../components/budget/FiturSheets'
import { DESK_COL, DESK_MAIN, DESK_SPLIT } from '../components/layout/Desktop'

const TOP = [
  { key: 'anggaran', label: 'Anggaran' },
  { key: 'tabungan', label: 'Tujuan' },
]

/* Judul header untuk layar kedua. Disamakan dengan judul yang dipasang halaman
   itu sendiri (`BudgetForm`, `RecurringList`, dst.) supaya judulnya tidak
   tertulis dua kali saat pindah ke submenu. */
const VIEW_TITLES = {
  tujuan: 'Semua tujuan',
  'arus-kas': 'Arus ke depan',
  perjalanan: 'Perjalanan',
  'harga-barang': 'Harga barang',
  'label-acara': 'Label acara',
  kesehatan: 'Cek kesehatan',
  'target-tahun': 'Target tahunan',
}

/* Menu Rencana (HP): halaman utama yang ringkas, bukan tumpukan tab.
   Segmen atas memilih Anggaran | Tabungan | Rutin. Masing-masing berupa kartu: Anggaran = cincin sisa bulan ini, dua kotak
   (terpakai, batas), lima kategori yang perlu dilihat + kartu Akan datang (`RutinPanel compact`); Tujuan = chip
   Pribadi | Bersama | Tahunan. Tab HP hanya dua (`UnderlineTabs`), pengaturan siklus lewat ikon gir. Laptop
   tetap punya Anggaran, Tabungan, Tabungan bersama, dan Rutin sebagai menu sidebar; Rutin = tagihan berulang
   terdekat dan pintu ke Arus ke depan (`RutinPanel`). Alat lain (Cek kesehatan, Aman beli
   ini?, dan seterusnya) bukan milik halaman ini: ia dibuka dari Semua fitur di Dashboard lewat `req`.
   Semua yang lain membuka layar sendiri (`view`) dengan tombol kembali:
   - 'tujuan'   daftar lengkap tujuan tabungan (buat, ubah, tambah/tarik dana),
   - 'arus-kas'  halaman Kelola yang sama dengan panel di laptop.
   Tabungan bersama bukan layar kedua: daftarnya tampil di halaman Tabungan, di bawah Tujuan; detail satu
   tabungan bersama menggantikan isi halaman itu (Tujuan disembunyikan, bukan dilepas, supaya daftarnya
   tidak dimuat ulang) dan tombol + di atas halaman membuka pilihan tujuan pribadi / bersama / gabung kode.
   Transaksi berulang, "Semua kategori", dan Saran bukan layar kedua: ketiganya terbuka sebagai modal
   (`modal`) di atas halaman utama.
   Layar itu punya satu entri riwayat (kunci `sub`), jadi back sistem kembali ke halaman utama; form dan
   lembar di dalamnya memakai kunci sendiri (`view`, `sheet`, `grup`) dan bersarang di atasnya. `view` sengaja
   state lokal: pindah menu dan kembali selalu mendarat di halaman utama (Dashboard menutup lapisannya dulu).
   Pilihan segmen diangkat ke Dashboard (`sub`) supaya bertahan saat pindah menu.
   `req` = permintaan dari Dashboard (widget, suara, saran, Pengaturan, Guide) yang dibaca sekali: sub, view,
   modal (beserta `start`/`draft`), `goalId`, dan `budgetPrefill`. `onReqDone` mengosongkannya di Dashboard.
   `EmbedContext` memberi tahu `KelolaHead` agar tidak memasang header kedua; tombol kembali hanya
   muncul di layar kedua. `d` = data dan fungsi dari Dashboard (nama sama dengan yang dipakai panel).
   Segmen atas diberi jarak `mt-6` dari baris aksi header, sama dengan isi pertama di Ringkasan: bilah header
   memudar sekitar 44-88 px di bawahnya, jadi isi yang mepet akan ikut pudar saat header kecil. */
export default function Rencana({ sub, onSub, onTitle, d, req = null, onReqDone }) {
  const { OfflineNote } = d
  /* Laptop: Anggaran, Tabungan, dan Tabungan bersama adalah menu sidebar. Di HP Tabungan bersama ikut
     halaman Tabungan, jadi `bersama` (tersisa saat jendela dikecilkan) dibaca sebagai `tabungan`. */
  const isDesktop = useIsDesktop()
  const seg = !isDesktop && sub === 'bersama' ? 'tabungan' : !isDesktop && sub === 'rutin' ? 'anggaran' : sub
  const [view, setView] = useState(null)
  /* `{ type: 'recur' | 'all' | 'saran', start?, draft?, n? }` atau null. `|| null`: useHeldPanel
     menganggap `false` sebagai "ada panel" (jendela muncul sendiri dan tak bisa ditutup). */
  const [modal, setModal] = useState(null)
  const modalHeld = useHeldPanel(modal || null)
  const closeModal = () => setModal(null)
  useViewLayer(!!modal, closeModal, 'sheet')
  /* Prefill ucapan "tambah anggaran …" dan tujuan yang langsung dibuka ke form Tambah dana. */
  const [budgetPrefill, setBudgetPrefill] = useState(null)
  const [focusGoalId, setFocusGoalId] = useState(null)
  /* Jenis tujuan yang tampil di tab Tujuan (HP): pribadi | bersama | tahunan. */
  const [chip, setChip] = useState('pribadi')
  /* Detail satu tabungan bersama yang sedang terbuka: `{ name, back }` atau `false` (dilaporkan Bersama). */
  const [bersamaDetail, setBersamaDetail] = useState(false)
  /* Permintaan buka lembar Buat/Gabung di Tabungan bersama (dari tombol + halaman Tabungan). */
  const [request, setRequest] = useState(null)
  /* Jumlah tabunganmu di Tabungan bersama (null selagi dimuat): menentukan kartu kosong gabungan. */
  const [groupCount, setGroupCount] = useState(null)
  /* Permintaan dari Dashboard dibaca sekali per token (`req.n`). */
  const reqSeen = useRef(0)
  useEffect(() => {
    if (!req || req.n === reqSeen.current) return
    reqSeen.current = req.n
    if (req.sub) onSub?.(req.sub)
    if (req.sub === 'bersama') setChip('bersama')
    else if (req.sub === 'tabungan' || req.goalId) setChip('pribadi')
    if (req.sub === 'tabungan' && !req.view && bersamaDetail?.back) bersamaDetail.back()
    if (req.view) {
      setView(req.view)
      onTitle?.(VIEW_TITLES[req.view] ?? null)
    } else {
      setView(null)
      onTitle?.(bersamaDetail ? bersamaDetail.name : null)
    }
    setModal(req.modal ? { type: req.modal, start: req.start, draft: req.draft ?? null, n: req.n } : null)
    if (req.goalId) setFocusGoalId(req.goalId)
    if (req.budgetPrefill) setBudgetPrefill(req.budgetPrefill)
    onReqDone?.()
  }, [req]) // eslint-disable-line react-hooks/exhaustive-deps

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

  /* Langganan yang tagihannya naik (dari riwayat transaksi) tampil di blok Berulang. */
  const naik = useMemo(
    () => hargaNaik({ txs: d.txs ?? [], recurring: d.base.recurring ?? [], categories: d.base.categories ?? [] }),
    [d.txs, d.base.recurring, d.base.categories],
  )
  const catatBeli = (item) => {
    closeModal()
    setTimeout(() => d.catatBeli(item), gerakMs(320))
  }
  /* Aksi saran dari dalam modal: tutup modal dulu, baru jalankan aksinya (menghindari dua lapisan riwayat). */
  const runInsight = (item) => {
    if (!modal) { d.runInsight(item); return }
    closeModal()
    setTimeout(() => d.runInsight(item), gerakMs(320))
  }
  /* Perkiraan akhir siklus (arus kas) dan satu saran teratas tampil langsung di halaman Anggaran; ketuk
     membuka rincian (`arus-kas`) atau daftar lengkap (`saran`). */
  const plan = {
    cash: d.cashflow?.enough ? d.cashflow : null,
    insight: d.insights?.[0] ?? null,
    total: d.insights?.length ?? 0,
    onCash: () => go('arus-kas'),
    onRun: runInsight,
    onDismiss: d.dismissInsight,
    onSeeAll: () => setModal({ type: 'saran' }),
  }
  /* Daftar tabungan bersama tampil langsung di halaman Tabungan (butuh internet). */
  const savingsMore = d.online
    ? <Bersama request={request} userId={d.userId} wallets={cashAccounts(d.accounts)} categories={d.base.categories}
               onDetail={setBersamaDetail} onCount={setGroupCount} />
    : <OfflineNote />

  /* Isi Tabungan bersama: menu sidebar di laptop, chip Bersama di tab Tujuan (HP). */
  const rutinOn = {
    onOpenList: () => setModal({ type: 'recur', start: 'list' }),
    onOpenItem: (id) => setModal({ type: 'recur', start: id }),
    onAdd: () => setModal({ type: 'recur', start: 'new', n: Date.now() }),
    onArus: () => go('arus-kas'),
  }
  /* HP: Rutin bukan tab lagi; tiga jadwal terdekat tampil sebagai kartu "Akan datang" di bawah Anggaran. */
  const akanDatang = (
    <RutinPanel compact recurring={d.base.recurring ?? []} categories={d.base.categories ?? []} naik={naik} {...rutinOn} />
  )
  const bersamaBlock = () => {
    const buka = (type) => setRequest({ type, n: Date.now() })
    /* Daftar di kolom utama, tombol di kolom kanan. Detail grup membagi kolomnya sendiri. Bungkusnya tetap
       sama di kedua keadaan supaya `Bersama` tidak dipasang ulang saat grup dibuka. */
    const split = isDesktop && !bersamaDetail
    return (
      <>
        {bersamaDetail && <KelolaHead title={bersamaDetail.name} onBack={bersamaDetail.back} />}
        <div className={split ? DESK_SPLIT + ' mt-4' : undefined}>
        {!bersamaDetail && d.online && (
          <div className="mt-4 flex flex-wrap items-center justify-end gap-2 lg:col-start-2 lg:row-start-1 lg:mt-0">
            <button type="button" onClick={() => buka('join')}
                    className="h-11 cursor-pointer rounded-full border border-line bg-[var(--surface)] px-5 text-[14px] font-bold text-ink">
              Gabung pakai kode
            </button>
            <button type="button" onClick={() => buka('create')}
                    className="h-11 cursor-pointer rounded-full bg-[var(--chip)] px-5 text-[14px] font-extrabold text-brand-600">
              + Buat tabungan
            </button>
          </div>
        )}
        <div className={split ? DESK_COL + ' lg:col-start-1 lg:row-start-1' : undefined}>
          {savingsMore}
          {d.online && groupCount === 0 && (
            <p className="mt-4 rounded-card border border-line bg-white p-6 text-center text-sm text-muted">
              Belum ada tabungan bersama. Buat baru atau gabung pakai kode.
            </p>
          )}
        </div>
        </div>
      </>
    )
  }

  let body
  if (view === 'perjalanan') {
    body = <div className={DESK_MAIN}><TripPanel userId={d.userId} txs={d.txs ?? []} /></div>
  } else if (view === 'harga-barang') {
    body = <div className={DESK_MAIN}><HargaBarang txs={d.txs ?? []} onClose={back} /></div>
  } else if (view === 'label-acara') {
    body = <div className={DESK_MAIN}><LabelAcara txs={d.txs ?? []} categories={d.base.categories ?? []} wallets={d.everyWallet ?? []} onClose={back} /></div>
  } else if (view === 'kesehatan') {
    body = (
      <div className={DESK_MAIN}>
        <CekKesehatan data={d.kesehatan} goals={d.goals} userId={d.userId} onChanged={d.load} tahun={d.tahun}
                      onTujuan={() => go('tujuan')} onTarget={() => go('target-tahun')} onClose={back} />
      </div>
    )
  } else if (view === 'target-tahun') {
    body = (
      <div className={DESK_MAIN}>
        <TargetTahun tahun={d.tahun} today={d.today} targets={d.targets} txs={d.txs ?? []} categories={d.base.categories ?? []}
                     bersih={d.bersih} onClose={back} />
      </div>
    )
  } else if (view === 'tujuan') {
    body = (
      <SavingsGoals userId={d.userId} goals={d.goals} entries={d.base.goalEntries ?? []} wallets={d.accounts}
                    balances={d.balances} listTitle="Semua tujuan" focusGoalId={focusGoalId}
                    onFocusHandled={() => setFocusGoalId(null)} onChanged={d.load} onClose={back} />
    )
  } else if (view === 'arus-kas') {
    body = <div className={DESK_MAIN}><CashflowPanel forecast={d.arusDepan} onClose={back} /></div>
  } else if (seg === 'rutin') {
    body = (
      <div className={DESK_MAIN}>
        <RutinPanel recurring={d.base.recurring ?? []} categories={d.base.categories ?? []} naik={naik} {...rutinOn} />
      </div>
    )
  } else if (seg === 'anggaran') {
    body = (
      <BudgetForm userId={d.userId} categories={d.base.categories} budgets={d.budgets} spent={d.spent}
                  grupGroups={d.base.categoryGroups ?? []} grupMap={d.base.categoryGroupMap ?? []}
                  cycle={d.cycle} payday={d.base.profile?.payday_day ?? null}
                  voicePrefill={budgetPrefill} onPrefillUsed={() => setBudgetPrefill(null)}
                  more={isDesktop ? null : akanDatang} plan={plan} onSeeAll={() => setModal({ type: 'all' })}
                  onChanged={d.load} onOpenCategories={d.openCategories} />
    )
  } else if (seg === 'bersama') {
    body = bersamaBlock()
  } else if (isDesktop) {
    body = (
      <>
        {bersamaDetail && <KelolaHead title={bersamaDetail.name} onBack={bersamaDetail.back} />}
        <SavingsGoals home userId={d.userId} goals={d.goals} entries={d.base.goalEntries ?? []} wallets={d.accounts}
                      balances={d.balances} more={isDesktop ? null : savingsMore} focusMore={!!bersamaDetail}
                      focusGoalId={focusGoalId} onFocusHandled={() => setFocusGoalId(null)}
                      sharedCount={d.online && !isDesktop ? groupCount : 0}
                      onAddShared={d.online && !isDesktop ? (type) => setRequest({ type, n: Date.now() }) : undefined}
                      onSeeAll={() => go('tujuan')} onChanged={d.load} />
        {!bersamaDetail && (
          <PosTahunan userId={d.userId} recurring={d.base.recurring ?? []} goals={d.goals} categories={d.base.categories ?? []}
                      links={d.posLinks} onFund={(goal) => setFocusGoalId(goal.id)} onChanged={d.load}
                      onAddSchedule={() => setModal({ type: 'recur', start: 'new', n: Date.now() })} />
        )}
      </>
    )
  } else {
    /* HP: satu jenis tujuan sekali tampil lewat chip (Pribadi, Bersama, Tahunan). */
    body = (
      <>
        {!bersamaDetail && <TujuanChips value={chip} onChange={setChip} />}
        {chip === 'pribadi' && (
          <SavingsGoals home userId={d.userId} goals={d.goals} entries={d.base.goalEntries ?? []} wallets={d.accounts}
                        balances={d.balances} focusGoalId={focusGoalId} onFocusHandled={() => setFocusGoalId(null)}
                        onSeeAll={() => go('tujuan')} onChanged={d.load} />
        )}
        {chip === 'bersama' && bersamaBlock()}
        {chip === 'tahunan' && (
          <PosTahunan userId={d.userId} recurring={d.base.recurring ?? []} goals={d.goals} categories={d.base.categories ?? []}
                      links={d.posLinks} onFund={(goal) => { setChip('pribadi'); setFocusGoalId(goal.id) }} onChanged={d.load}
                      onAddSchedule={() => setModal({ type: 'recur', start: 'new', n: Date.now() })} />
        )}
      </>
    )
  }

  return (
    <EmbedContext.Provider value>
      <div data-flat="">
        {!isDesktop && !view && !bersamaDetail && (
          <div className="sticky top-[calc(env(safe-area-inset-top)+56px)] z-10 mt-3">
            <UnderlineTabs label="Bagian Rencana" value={seg} items={TOP} className="pr-12"
                           onChange={(k) => { if (k === 'tabungan' && seg !== 'tabungan') setChip('pribadi'); onSub(k) }} />
            <button type="button" aria-label="Pengaturan Rencana" onClick={() => setModal({ type: 'pengaturan' })}
                    className="absolute right-0 top-0 grid h-11 w-12 cursor-pointer place-items-center text-muted">
              <Icon name="av-tune" size={20} ui />
            </button>
          </div>
        )}
        {body}
      </div>
      {modalHeld.mounted && modalHeld.data && (
        modalHeld.data.type === 'pengaturan' ? (
          <Modal closing={modalHeld.closing} label="Pengaturan Rencana" onClose={closeModal} smooth>
            <PengaturanRencana userId={d.userId} payday={d.base.profile?.payday_day ?? null} online={d.online}
                               onChanged={d.load} onClose={closeModal} />
          </Modal>
        ) : modalHeld.data.type === 'recur' ? (
          <Modal closing={modalHeld.closing} label="Transaksi berulang" onClose={closeModal} smooth>
            <RecurringList key={modalHeld.data.n ?? modalHeld.data.start ?? 'recur'}
                           start={modalHeld.data.start ?? 'list'} draft={modalHeld.data.draft ?? null}
                           items={d.base.recurring} accounts={d.accounts} allWallets={d.everyWallet}
                           categories={d.base.categories} reload={d.load} onClose={closeModal} />
          </Modal>
        ) : modalHeld.data.type === 'all' ? (
          <Modal closing={modalHeld.closing} label="Semua kategori" onClose={closeModal} smooth>
            <BudgetAll userId={d.userId} categories={d.base.categories} budgets={d.budgets} spent={d.spent}
                       grupGroups={d.base.categoryGroups ?? []} grupMap={d.base.categoryGroupMap ?? []}
                       payday={d.base.profile?.payday_day ?? null} online={d.online}
                       showSettings={isDesktop} onChanged={d.load} onOpenCategories={d.openCategories} onClose={closeModal} />
          </Modal>
        ) : modalHeld.data.type === 'beli' ? (
          <Modal closing={modalHeld.closing} label="Aman gak kalau beli ini" onClose={closeModal} smooth>
            <BeliSheet key={modalHeld.data.n ?? 0} d={d} onClose={closeModal} onCatat={catatBeli} awal={modalHeld.data.awal}
                       onSimpan={() => setModal({ type: 'ingin' })} />
          </Modal>
        ) : modalHeld.data.type === 'ingin' ? (
          <Modal closing={modalHeld.closing} label="Daftar keinginan" onClose={closeModal} smooth>
            <InginSheet d={d} onClose={closeModal}
                        onCek={(x) => setModal({ type: 'beli', n: Date.now(), awal: x ? `beli ${x.name} ${x.price}` : '' })} />
          </Modal>
        ) : modalHeld.data.type === 'zakat' ? (
          <Modal closing={modalHeld.closing} label="Zakat dan sedekah" onClose={closeModal} smooth>
            <ZakatSheet d={d} onClose={closeModal} onCatat={catatBeli} />
          </Modal>
        ) : modalHeld.data.type === 'proyeksi' ? (
          <Modal closing={modalHeld.closing} label="Simulasi jangka panjang" onClose={closeModal} smooth>
            <ProyeksiSheet d={d} onClose={closeModal} />
          </Modal>
        ) : modalHeld.data.type === 'rekap' ? (
          <Modal closing={modalHeld.closing} label="Rekap siklus lalu" onClose={closeModal} smooth>
            <RekapSheet d={d} onClose={closeModal} />
          </Modal>
        ) : (
          <Modal closing={modalHeld.closing} label="Saran" onClose={closeModal}>
            <Insights insights={d.insights} status={d.status} narasi={d.saranNarasi} safe={d.safe} cycle={d.cycle}
                      onAction={runInsight} onDismiss={d.dismissInsight} onClose={closeModal} />
          </Modal>
        )
      )}
    </EmbedContext.Provider>
  )
}
