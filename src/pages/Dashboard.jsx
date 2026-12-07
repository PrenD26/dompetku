import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/data/supabase'
import { maskedRupiah, rupiah, useMasked } from '../lib/util/format'
import { downloadCsv, fetchAllTransactions } from '../lib/impor/csv'
import { backupNow, autoEnabled, isDue } from '../lib/data/backup'
import { buildHoldings, totalOf } from '../lib/finance/investasi'
import {
  isNetworkError, usePending, syncQueue, project, saveCache, loadCache,
  retryItem, removeItem, clearQueue, readProfile, saveProfile,
} from '../lib/data/offline'
import { btn, btn2, card } from '../lib/view/ui'
import Modal from '../components/ui/Modal'
import AddWallet from '../components/wallet/AddWallet'
import AddCategory from '../components/category/AddCategory'
import AddTransaction from '../components/transaction/AddTransaction'
import BatchReview from '../components/transaction/BatchReview'
import QuickCapture from '../components/transaction/QuickCapture'
import ScanReceipt from '../components/transaction/ScanReceipt'
import ImportTransactions from '../components/transaction/ImportTransactions'
import WalletBalance from '../components/wallet/WalletBalance'
import Manage from '../components/settings/Manage'
import BudgetCard from '../components/budget/BudgetCard'
import BudgetForm from '../components/budget/BudgetForm'
import DueCard from '../components/budget/DueCard'
import ConfirmRecurring from '../components/transaction/ConfirmRecurring'
import RecurringList from '../components/transaction/RecurringList'
import PendingCard from '../components/transaction/PendingCard'
import DataStatus from '../components/layout/DataStatus'
import Icon from '../components/ui/Icon'
import OneHeader, { useIsDesktop } from '../components/layout/OneHeader'
import KelolaFrame from '../components/layout/KelolaFrame'
import ScrollSeed from '../components/layout/ScrollSeed'
import { computeBootFacts, saveBootInsight } from '../lib/view/bootInsight'
import KelolaHead from '../components/layout/KelolaHead'
import Dock from '../components/layout/Dock'
import Rail from '../components/layout/Rail'
import { NAV_ITEMS } from '../components/layout/items'
import Settings from '../components/settings/Settings'
import Investasi from './Investasi'
import Riwayat from './Riwayat'
import Bersama from './Bersama'
import { toast, useToastFrom } from '../lib/view/toast'
import { isGuest } from '../lib/auth/guest'
import TxRow from '../components/transaction/TxRow'
import { dayLabel, groupByDay, newestFirst } from '../lib/util/dates'
import SearchPanel from '../components/transaction/SearchPanel'
import { ask } from '../lib/view/confirm'
import { CSV_HEADER, csvRows, deleteEffects } from '../lib/finance/riwayat'
import { disableNotifications } from '../lib/chat/notify'
import { groupShares } from '../lib/data/local'
import { cycleFor, safeToSpend } from '../lib/finance/budget'
import { netWorth } from '../lib/finance/networth'
import { learnRules } from '../lib/finance/rules'
import { afterBack, pushLayer, strayViews, useLayerBack, useViewLayer } from '../lib/view/history'
import { useHeldPanel } from '../lib/view/panel'
import { reduced } from '../lib/view/smooth'
import { lockScroll, unlockScroll } from '../lib/view/scrolllock'
import { useVoice } from '../lib/view/voice'
import VoicePill from '../components/ui/VoicePill'
import { dismissAllowed, VOICE_TAP_GUARD_MS } from '../lib/view/voicePill'
import { parseVoice, parseVoiceBatch } from '../lib/chat/voiceCapture'
import { parseDebtVoice } from '../lib/chat/voiceDebt'
import { askNiat, needsNiat } from '../lib/chat/voiceNiat'
import { noteHit, readLessons, recallLesson, saveLesson } from '../lib/chat/voiceLearn'
import { kamusStale, readKamus, refreshKamus, votePayload, withLearn } from '../lib/chat/voiceKamus'
import { guessLocal, readWords, saveWords } from '../lib/chat/voiceWords'
import { aiRoute, splitWake, VOICE_EXAMPLE } from '../lib/chat/voiceWake'
import { askVoice } from '../lib/chat/voiceAsk'
import { cariAnswer } from '../lib/chat/voiceCari'
import { parseMenuVoice } from '../lib/chat/voiceMenu'
import { applyAliases, readAliases, saveAlias } from '../lib/chat/voiceAlias'
import VoiceAnswerCard from '../components/ui/VoiceAnswerCard'
import { stopSpeak } from '../lib/view/speak'
import { aiOn, shareOn } from '../lib/view/avaraAi'
import { attachSwipe, neighbor } from '../lib/view/swipe'
import NavDebug from '../components/layout/NavDebug'
import WealthSources from '../components/wallet/WealthSources'
import WealthHero from '../components/wallet/WealthHero'
import DebtReceivable from '../components/debt/DebtReceivable'
import GoalCard from '../components/budget/GoalCard'
import SavingsGoals from '../components/budget/SavingsGoals'
import InsightCard from '../components/budget/InsightCard'
import Insights from '../components/budget/Insights'
import CashflowCard from '../components/budget/CashflowCard'
import CashflowPanel from '../components/budget/CashflowPanel'
import WalletDetail from '../components/wallet/WalletDetail'
import CycleCard from '../components/budget/CycleCard'
import { buildInsights } from '../lib/finance/insights'
import { forecast } from '../lib/finance/cashflow'
import { EYEBROW } from '../components/ui/PanelParts'
import { navTransition } from '../lib/view/vt'
import CardStack from '../components/wallet/CardStack'
import { EditBar, EditEntry, EditList, EditReset, EditStack, HiddenTray } from '../components/budget/RingkasanEditor'
import {
  STACKABLE, WIDGETS, defaultLayout, isDefault, moveTo, moveWidget, plan, readLayout,
  setSize, setStack, sizeOf, toRows, toggleHidden, writeLayout,
} from '../lib/finance/ringkasan'

/* Diagnosa kedip ganti tab: buka dengan `?navdebug=1`. Lihat NavDebug.jsx. */
const NAVDEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('navdebug')
const NAV_KEYS = NAV_ITEMS.map(([key]) => key)
/* Gestur geser tidak boleh berangkat dari kolom isian atau dari elemen yang
   menggulir sendiri — selektornya tinggal di `lib/swipe.js` (`attachSwipe`),
   satu tempat dengan logika gesturnya. */
const KIND_LABEL = { tunai: 'Tunai', bank: 'Bank', ewallet: 'E-wallet' }
const TITLES = { ringkasan: 'Ringkasan', riwayat: 'Riwayat', investasi: 'Investasi' }
/* Judul pita di Ringkasan. Kecil dan redup supaya tidak bersaing dengan angka,
   tapi cukup tegas untuk memecah halaman jadi tiga bagian yang terbaca. */
const ZONE = 'm-0 px-1 text-[13px] font-semibold text-muted'
/* Tombol ikon polos 44 px di baris aksi OneHeader (HP). */
const ICON_BTN = 'grid h-11 w-11 cursor-pointer place-items-center rounded-full text-ink disabled:cursor-not-allowed disabled:opacity-60'
const greet = () => {
  const h = new Date().getHours()
  return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'
}
const EMPTY = {
  accounts: [], openings: [], txs: [], categories: [], investments: [],gtx: [],
  trades: [], budgets: [], snapshots: [], recurring: [], profile: null, debts: [], goals: [],
}
/* Saran yang disembunyikan disimpan per pengguna dan per siklus. Nilainya awal
   siklus saat saran disembunyikan, bukan tanggal sembunyinya: begitu siklus
   berganti, saran yang sama boleh muncul lagi tanpa pembersihan manual. */
const hiddenKey = (uid) => `avara:saran:${uid}`
const readHiddenInsights = (uid) => {
  try { return JSON.parse(localStorage.getItem(hiddenKey(uid)) || '{}') } catch { return {} }
}
const writeHiddenInsights = (uid, map) => {
  try { localStorage.setItem(hiddenKey(uid), JSON.stringify(map)) } catch { /* penyimpanan penuh */ }
}

/* Pengaturan (kunci panel `menu`: profil + menu Kelola) dan semua halaman yang dibuka darinya
   tampil sebagai panel layar penuh (bukan lembar dari bawah), lewat `KelolaFrame`. `cari` dan
   `scan` ikut: halaman penuh berlatar `--base` dengan kartu putih besar (gaya
   One UI / iOS), bukan lembar putih. `menu` sendiri tidak dibungkus `KelolaFrame` karena
   `Settings` memegang bingkainya sendiri (lihat `KelolaFrame on=` di render panel). */
const KELOLA_FULL = new Set(['menu', 'saran', 'anggaran', 'tujuan', 'bersama', 'kelola', 'hutang-piutang', 'berulang', 'impor', 'kekayaan', 'wallets', 'arus-kas', 'cari', 'scan'])

/* Nama dialog untuk pembaca layar. Satu peta di sini supaya `aria-label` panel
   tidak perlu ditulis ulang di setiap cabang render, dan panel baru otomatis
   punya nama wajar. */
const PANEL_LABEL = {
  cari: 'Cari transaksi',
  edit: 'Ubah transaksi',
  kekayaan: 'Rincian kekayaan',
  wallets: 'Pilih wallet',
  menu: 'Pengaturan',
  wallet: 'Wallet baru',
  kategori: 'Kategori baru',
  scan: 'Scan struk',
  'catat-cepat': 'Catat cepat',
  batch: 'Tinjau transaksi',
  transaksi: 'Catat transaksi',
  impor: 'Impor transaksi',
  saldo: 'Atur saldo',
  kelola: 'Wallet dan kategori',
  'hutang-piutang': 'Hutang dan piutang',
  anggaran: 'Anggaran',
  saran: 'Saran',
  'arus-kas': 'Arus kas',
  tujuan: 'Tujuan tabungan',
  bersama: 'Tabungan bersama',
  berulang: 'Transaksi berulang',
  konfirmasi: 'Konfirmasi tagihan',
}

export default function Dashboard({ session, onReady }) {
  const userId = session.user.id
  const [base, setBase] = useState(() => ({ ...EMPTY, profile: readProfile(userId) }))
  const [confirmItem, setConfirmItem] = useState(null)
  const [editTx, setEditTx] = useState(null)
  const [hiddenInsights, setHiddenInsights] = useState(() => readHiddenInsights(userId))
  /* Kata kunci awal saat panel Cari dibuka dari sebuah saran. */
  const [searchQuery, setSearchQuery] = useState('')
  /* Mikrofon di kolom cari (HP): satu tombol, dua fungsi (`onVoice`, di bawah). Ucapan biasa jadi
     kata kunci dan panel Cari terbuka dengan hasilnya; ucapan berawalan "tambah"/"catat" membuka
     form Catat yang sudah terisi. Scan struk tetap ada di menu tahan tombol +. `onVoice` baru
     dideklarasikan setelah data akun siap; callback ini hanya dipanggil setelah render selesai. */
  const voice = useVoice((t) => {
    /* Hasil akhir tiba selagi pil AI masih tampil. Pil ditutup dulu (entri riwayat `ai` dibuang lewat
       back) dan `onVoice` menunggu back itu tiba: kalau `onVoice` langsung membuka panel/form, entri
       panel itulah yang terbuang oleh back pil dan panelnya menutup sendiri. Di laptop tak ada pil. */
    voice.cancel()
    if (desktopNow.current) onVoice(t)
    else afterBack(() => onVoice(t))
  })
  /* Jawaban pertanyaan suara ("berapa saldo BCA"); null = tidak ada kartu. */
  const [voiceAnswer, setVoiceAnswer] = useState(null)
  /* Asal animasi pil: ukuran lingkaran tombol AI saat ditekan (lihat `startVoice`). */
  const pillOrigin = useRef(null)
  /* Penjaga klik penutup. Tombol AI hilang saat ditekan dan pil muncul tepat di bawah jari, jadi klik yang
     menyusul setelah jari diangkat jatuh ke gelombang pil atau latar gelap dan menutup pil seketika.
     Selama tombol masih ditekan nilainya Infinity; setelah dilepas, ketukan yang menyusul diabaikan sebentar. */
  const pillGuard = useRef(0)
  const canDismiss = () => dismissAllowed(performance.now(), pillGuard.current)
  /* Tombol asisten suara di Dock: menutup jawaban lama dan menghentikan bacaan sebelum mikrofon menyala.
     Lingkaran tombol diukur SEBELUM sesi dimulai karena tombolnya langsung dilepas saat pil tampil;
     ukuran itu jadi asal animasi pil (VoicePill). Sesi dimulai dalam mode tahan: hasil akhir ditahan
     sampai tombol dilepas (`releaseVoice`), atau tap singkat mengubahnya jadi mode dengar terus. */
  const armVoice = (originEl) => {
    const b = originEl?.getBoundingClientRect?.()
    pillOrigin.current = b?.width && b?.height
      ? { left: b.left, top: b.top, width: b.width, height: b.height }
      : null
    pillGuard.current = Infinity
    voice.start({ auto: false, keepAlive: true })
  }
  const startVoice = (originEl) => {
    stopSpeak(); setVoiceAnswer(null); armVoice(originEl)
  }
  /* Ketuk singkat: pil tetap terbuka (hanya gelombang, geser kembali, atau area gelap yang menutup);
     ucapan diproses sendiri setelah diam sebentar. */
  const tapVoice = () => {
    pillGuard.current = performance.now() + VOICE_TAP_GUARD_MS
    voice.setAuto(true)
  }
  /* Lanjut bertanya dengan suara dari kartu jawaban. Jawaban lama SENGAJA tidak dibuang:
     `onVoice` membaca `voiceAnswer.follow`, jadi "kalau bulan lalu" tetap mengacu ke jawaban
     yang sedang tampil. Kartu disembunyikan selama pil tampil, dan membatalkan pil
     mengembalikan jawaban lama tanpa membacakannya ulang. */
  const followVoice = (el) => { stopSpeak(); armVoice(el); tapVoice() }
  /* Ucapan diproses lewat jalur yang sama dengan hasil otomatis (`onVoice`), setelah entri
     riwayat pil dibuang lewat back. */
  const processVoice = (t) => {
    if (desktopNow.current) onVoice(t)
    else afterBack(() => onVoice(t))
  }
  /* Lepas tombol AI: proses ucapan yang sudah tertangkap. Belum ada ucapan = biarkan pil terbuka. */
  const releaseVoice = () => {
    pillGuard.current = performance.now() + VOICE_TAP_GUARD_MS
    voice.release((t) => { if (t) processVoice(t) })
  }
  /* Ketuk gelombang: proses ucapan; bila belum ada ucapan, tutup pil tanpa memproses. */
  const finishVoice = () => {
    if (!canDismiss()) return
    const t = voice.finish()
    if (t) processVoice(t)
    else voice.cancel()
  }
  /* Prefill kategori dari ucapan ("buat kategori pemasukan hadiah"). */
  const [categoryPrefill, setCategoryPrefill] = useState(null) // { name, kind }
  /* Prefill wallet dari ucapan ("buat wallet BCA"). */
  const [walletPrefill, setWalletPrefill] = useState(null) // { name, kind }
  /* Prefill anggaran dari ucapan ("tambah anggaran makan 500 ribu"). */
  const [budgetPrefill, setBudgetPrefill] = useState(null) // { name, amount }
  /* Beberapa transaksi dari satu ucapan, menunggu ditinjau/disimpan. */
  const [batch, setBatch] = useState(null)
  /* Filter jenis panel Cari. Disimpan di sini (bersama `searchQuery`) karena
     panel Cari di-unmount saat sebuah hasil dibuka; tanpa ini kata kunci dan
     filter hilang ketika pengguna kembali dari layar ubah transaksi. */
  const [searchFilter, setSearchFilter] = useState('semua')
  const [tab, setTab] = useState('ringkasan')
  /* Panel Tabungan bersama sedang menampilkan detail satu tabungan: judul panel diganti nama tabungan. */
  const [bersamaDetail, setBersamaDetail] = useState(false)
  /* Tab yang sudah pernah dibuka tetap ter-mount (disembunyikan saat tidak aktif)
     supaya daftar panjang tidak dimuat ulang dan filter tidak hilang tiap pindah.
     Tabungan bersama bukan tab lagi, melainkan panel Kelola: ia hanya terpasang saat dibuka, jadi
     langganan realtime-nya tidak pernah jalan di latar. */
  const [mounted, setMounted] = useState(['ringkasan'])
  /* Arah animasi pindah menu: 1 = masuk dari kanan, -1 = dari kiri, 0 = belum
     pernah pindah (paint pertama tidak dianimasikan supaya tidak menunda
     tampilan awal). */
  const [dir, setDir] = useState(0)
  const tabAnim = dir === 0 ? undefined : dir > 0 ? 'anim-tab-right' : 'anim-tab-left'
  /* Posisi scroll per tab — pindah tab tidak boleh mendarat di tengah halaman. */
  const scrollByTab = useRef({})
  const scrollFirst = useRef(true)
  /* HP: tiap pindah menu OneHeader (`viewKey`) membawa halaman ke paling atas dengan header besar,
     dianimasikan bila header tadi kecil; posisi gulir per menu tidak diingat. Di sini hanya laptop. */
  const isDesktop = useIsDesktop()
  const desktopNow = useRef(isDesktop)
  useEffect(() => { desktopNow.current = isDesktop }, [isDesktop])
  /* Pil asisten AI (HP): halaman di belakangnya digelapkan (sama dengan menu tahan tombol Catat) dan
     dikunci supaya tidak bisa digulir. Ketuk bagian gelap, swipe/tombol back (entri riwayat `ai`),
     atau ketuk pil = berhenti mendengarkan. Pil dan latar ditahan 240 ms agar animasi susut ke tombol
     AI (220 ms + ekor) selesai sebelum keduanya dilepas. */
  const pillUp = voice.on && !isDesktop
  const pill = useHeldPanel(pillUp || null, () => (reduced() ? 0 : 240))
  const pillScrim = useHeldPanel(pillUp || null, () => (reduced() ? 0 : 240))
  /* Mikrofon hanya berguna bila pengenal suara ada dan pil bisa tampil. */
  const canVoice = voice.supported && !isDesktop
  useViewLayer(pillUp, () => voice.cancel(), 'ai')
  useEffect(() => {
    if (!pillScrim.mounted) return undefined
    lockScroll()
    return unlockScroll
  }, [pillScrim.mounted])
  const changeTab = useCallback((k) => {
    if (k === tab) return
    /* Arah geser pindah menu = urutan di `nav/items.js` (sumber tunggal daftar
       menu). Naik urutan → konten masuk dari kanan, turun → dari kiri. */
    setDir(NAV_ITEMS.findIndex(([key]) => key === k) < NAV_ITEMS.findIndex(([key]) => key === tab) ? -1 : 1)
    scrollByTab.current[tab] = window.scrollY
    setTab(k)
    setMounted((m) => (m.includes(k) ? m : [...m, k]))
  }, [tab])
  useLayoutEffect(() => {
    if (scrollFirst.current) { scrollFirst.current = false; return }
    if (!desktopNow.current) return
    const y = scrollByTab.current[tab] ?? 0
    if (window.scrollY !== y) window.scrollTo(0, y)
  }, [tab])

  /* Tata letak Ringkasan (urutan, sembunyikan, ukuran, tumpukan) — lib/ringkasan.js.
     Disimpan per pengguna di perangkat ini. Mode atur ditutup saat pindah menu
     supaya tidak "tertinggal" aktif saat pengguna kembali. */
  const [layout, setLayout] = useState(() => readLayout(userId))
  const [editing, setEditing] = useState(false)
  const changeLayout = (fn) => {
    const next = fn(layout)
    if (next === layout) return
    setLayout(next)
    writeLayout(userId, next)
  }
  useEffect(() => { if (tab !== 'ringkasan') setEditing(false) }, [tab])
   const [panelNow, setPanel] = useState(null)
  /* true selama sub-halaman dibuka dari menu Kelola: tombol kembali ke menu, bukan menutup modal. */
  const fromMenu = useRef(false)
  /* Gulir Pengaturan saat salah satu baris Kelola dibuka; dipulihkan saat kembali ke menu. 0 = buka baru. */
  const menuY = useRef(0)
  /* true bila sub-halaman Kelola punya entri riwayat sendiri di atas entri menu. */
  const menuExtra = useRef(false)
  /* true selama layar ubah transaksi dibuka dari hasil pencarian: kembali
     (tombol back, gestur, tombol di layar) mundur satu langkah ke Cari, bukan
     menutup semuanya. Memakai `menuExtra` untuk entri riwayat tambahan, sama
     seperti Kelola → sub-halaman. */
  const fromSearch = useRef(false)
  /* true selama form Catat dibuka lewat "Tambah dana" dari Tujuan tabungan.
     Form itu punya entri riwayat sendiri DI ATAS entri Tujuan, jadi back
     (gestur, tombol sistem, tombol di layar) mundur satu langkah ke Tujuan —
     bukan ke menu Kelola atau menutup semuanya. Dulu `setPanel('transaksi')`
     mengganti panel tanpa entri baru, sehingga back membuang entri Tujuan dan
     jatuh ke entri menu. */
  const goalExtra = useRef(false)
  /* Tab awal panel Kelola: dibuka dari Anggaran lewat "Buka kategori" → 'kategori'.
     Dikembalikan ke 'wallet' begitu panel Kelola tidak lagi aktif. */
  const kelolaTab = useRef('wallet')
  useEffect(() => { if (panelNow !== 'kelola') kelolaTab.current = 'wallet' }, [panelNow])
  const openCategories = () => { kelolaTab.current = 'kategori'; navTransition('push', () => setPanel('kelola')) }
  const [profileOrigin, setProfileOrigin] = useState(null)
  const [profileOriginEl, setProfileOriginEl] = useState(null)
  /* Halaman awal Pengaturan saat dibuka lewat suara ("buka menu preferensi").
     Dikosongkan lagi begitu panel ditutup supaya pembukaan biasa mulai dari menu. */
  const [settingsPage, setSettingsPage] = useState(null)
  const [scanPrefill, setScanPrefill] = useState(null)
  const [importFile, setImportFile] = useState(null)
  const [saldoWallet, setSaldoWallet] = useState(null)
  const [focusDebt, setFocusDebt] = useState(null)
  /* Perintah suara hutang/piutang: { action:'add', prefill } atau { action:'pay', debtId, amount, walletId }. */
  const [debtVoice, setDebtVoice] = useState(null)
  /* Nomor permintaan AI terakhir: jawaban lama yang datang terlambat tidak boleh
     menimpa ucapan yang lebih baru. */
  const niatSeq = useRef(0)
  const [loaded, setLoaded] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const [cachedAt, setCachedAt] = useState(null)
  const [error, setError] = useState('')
  /* Sembunyikan angka — hanya kartu Total Kekayaan di halaman ini plus
     lembar Rinciannya, bukan seluruh aplikasi. Sakelarnya tinggal di lib/format.js dan `maskedRupiah()` yang
     menyamarkan; `useMasked()` di sini hanya untuk memicu render ulang pohon
     supaya kartu lain ikut berubah saat sakelar di hero ditekan. */
  /* Nilainya dipakai sebagai dependensi mesin saran: saat angka disembunyikan,
     teks saran harus diformat ulang dengan `maskedRupiah()`. */
  const masked = useMasked()
  const [needBackup, setNeedBackup] = useState(false)
  const autoTried = useRef(false)
  const queue = usePending(userId)
  /* Mengirim antrean dari bilah status. Dijaga di sini (bukan di DataStatus)
     supaya bilah tetap murni tampilan dan tombolnya tidak bisa ditekan ganda. */
  const [syncing, setSyncing] = useState(false)
  useToastFrom(error, setError)

  /* Panel (modal) didorong ke riwayat: gestur/tombol back sistem menutup panel,
     bukan keluar aplikasi. Sub-halaman di dalam panel (mis. Profil) punya entri
     sendiri, jadi back pertama menutup sub-halaman dan Dashboard mengabaikannya
     selama state riwayat masih menunjuk ke sebuah panel. */
  const layerPushed = useRef(false)
  useEffect(() => {
    if (panelNow && !layerPushed.current) {
      pushLayer(panelNow, 'panel')
      layerPushed.current = true
      /* Pengaturan dibuka langsung di sub-halaman lewat suara: entri `profil`
         didorong SESUDAH entri panel, jadi back kembali ke menu Pengaturan
         dulu (urutan efek anak-induk membuat Settings tidak bisa melakukannya). */
      if (panelNow === 'menu' && settingsPage) pushLayer(settingsPage, 'profil')
    } else if (panelNow && layerPushed.current && (fromMenu.current || fromSearch.current)
               && panelNow !== 'menu' && panelNow !== 'cari' && !menuExtra.current) {
      /* Menu/Cari → sub-halaman: entri kedua, supaya back sistem kembali ke
         menu atau ke hasil pencarian. */
      pushLayer(panelNow, 'panel')
      menuExtra.current = true
    } else if (!panelNow && layerPushed.current) {
      layerPushed.current = false
      /* Formulir di dalam panel (mis. Buat tujuan) punya entri `view` sendiri;
         bila masih terbuka saat panel ditutup, entri itu ikut dibuang. */
      const steps = (menuExtra.current ? -2 : -1) - (goalExtra.current ? 1 : 0) - strayViews()
      menuExtra.current = false
      goalExtra.current = false
      history.go(steps)
    }
  }, [panelNow, settingsPage])
  useEffect(() => {
    if (panelNow !== 'menu' && settingsPage !== null) setSettingsPage(null)
  }, [panelNow, settingsPage])
  useLayerBack((st) => {
    if (st && st.panel) {
      if (goalExtra.current && st.panel === 'tujuan') {
        /* Dari form Catat (Tambah dana) kembali ke daftar Tujuan tabungan. */
        goalExtra.current = false
        navTransition('back', () => setPanel('tujuan'))
        return
      }
      if (menuExtra.current && st.panel === 'menu') {
        menuExtra.current = false
        navTransition('back', () => setPanel('menu'))
      } else if (menuExtra.current && st.panel === 'cari') {
        menuExtra.current = false
        fromSearch.current = false
        setPanel('cari')
      }
      return
    }
    menuExtra.current = false
    goalExtra.current = false
    fromSearch.current = false
    layerPushed.current = false
    setPanel(null)
    setScanPrefill(null)
  })
  // Tahan isi panel sebentar supaya bisa beranimasi saat ditutup.
  // Pengaturan (dan halaman yang dibuka darinya) menyusut dengan lingkaran clip-path 440 ms
  // → tahan 460, selama asal lingkarannya (`profileOrigin`) masih ada.
  // Panel lain (Catat, ubah transaksi, sheet) memakai `anim-swipe-out` 240 ms
  // → tahan 260. Asal animasi dibersihkan saat panel dilepas.
  const { data: panel, closing } = useHeldPanel(panelNow, () => (profileOrigin ? 460 : 260), () => {
    setProfileOrigin(null); setProfileOriginEl(null)
  })
  const netFirst = useRef(true)
  useEffect(() => {
    if (netFirst.current) { netFirst.current = false; if (online) return }
    /* Offline sekarang punya bilah status permanen (DataStatus), jadi toast
       offline tidak perlu lagi — dulu ia muncul cepat lalu hilang. Kabar
       "kembali online" tetap berguna karena sifatnya sesaat. */
    if (online) toast.success('Kembali online. Catatan yang menunggu dikirim otomatis.', { id: 'net', duration: 3500 })
  }, [online])
  const load = useCallback(async () => {
    const fromCache = async () => {
      const c = await loadCache(userId)
      if (c?.data) { setBase({ ...EMPTY, ...c.data }); setCachedAt(c.at) }
      setError('')
      setLoaded(true)
    }

    if (!navigator.onLine) return fromCache()

    let txs
    try {
      txs = await fetchAllTransactions()
    } catch (e) {
      if (isNetworkError(e)) return fromCache()
      setError(e.message)
      setLoaded(true)
      return
    }

    const results = await Promise.all([
      supabase.from('account_balances').select('*'),
      supabase.from('accounts').select('id, opening_balance'),
      supabase.from('categories').select('*').order('name'),
      supabase.from('investments').select('*').order('created_at'),
      supabase.from('investment_trades').select('*'),
      supabase.from('budgets').select('*'),
      supabase.from('wealth_snapshots').select('day, saldo, investasi').order('day'),
      supabase.from('recurring').select('*').order('next_due'),
      supabase.from('profiles').select('full_name, avatar_url, payday_day').eq('id', userId).maybeSingle(),
         supabase.from('group_transactions').select('group_id, kind, amount, occurred_on, ref_tx').eq('user_id', userId),
      supabase.from('debts').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      supabase.from('savings_goals').select('*').order('created_at'),
    ])
    if (results.some((r) => isNetworkError(r.error))) return fromCache()

   const [a, o, c, i, tr, b, s, rc, pf, gt, db, gl] = results
    const err = results.find((r) => r.error)?.error
    setError(err ? err.message : '')
    const data = {
      accounts: a.data ?? [],
      openings: o.data ?? [],
      txs,
      categories: c.data ?? [],
      investments: i.data ?? [],
      trades: tr.data ?? [],
      budgets: b.data ?? [],
      snapshots: s.data ?? [],
      recurring: rc.data ?? [],
      profile: pf.data ?? null,
      gtx: gt.data ?? [],
      debts: db.data ?? [],
      goals: gl.data ?? [],
    }
    setBase(data)
    if (!err) {
      saveCache(userId, data)
      saveProfile(userId, {
        full_name: data.profile?.full_name ?? null,
        avatar_url: data.profile?.avatar_url ?? null,
        payday_day: data.profile?.payday_day ?? null,
      })
    }
    setCachedAt(null)
    setLoaded(true)
  }, [userId])

  useEffect(() => { load() }, [load])

  /* Kirim antrean manual dari bilah status: jalur yang sama dengan tombol di
     kartu Pending, tapi tetap tersedia saat kartu itu tidak terlihat. */
  const syncNow = async () => {
    if (syncing) return
    setSyncing(true)
    try { await syncQueue(userId); await load() } finally { setSyncing(false) }
  }

  /* Layar pembuka (App.jsx) baru dilepas setelah data pertama ada — supaya
     angka "Rp 0" dari EMPTY tidak pernah terlihat. Satu efek di sini menutup
     SEMUA jalur `load()` (server, cache, dan galat). */
  useEffect(() => { if (loaded) onReady?.() }, [loaded, onReady])

  // Kirim antrean saat online, saat aplikasi dibuka lagi, dan berkala
  useEffect(() => {
    const run = async () => {
      const r = await syncQueue(userId)
      if (r.sent > 0) load()
    }
    const onOnline = () => { setOnline(true); run().then(load) }
    const onOffline = () => setOnline(false)
    const onVisible = () => { if (document.visibilityState === 'visible') run() }
    run()
    const timer = setInterval(run, 30000)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [userId, load])

  // Cadangan otomatis harian (sekali per sesi); kalau perlu persetujuan, tampilkan pengingat
  useEffect(() => {
    if (!loaded || !online || autoTried.current) return
    autoTried.current = true
    if (!autoEnabled(userId) || !isDue(userId)) return
    backupNow(session.user, { interactive: false }).catch(() => setNeedBackup(true))
  }, [loaded, online, userId, session.user])

  const backupFromReminder = async () => {
    setBackupBusy(true)
    try {
      await backupNow(session.user, { interactive: true })
      setNeedBackup(false)
            toast.success('Cadangan tersimpan di Google Drive.', { id: 'backup', duration: 3500 })
    } catch (e) {
      setError(e.message || 'Cadangan gagal')
    }
    setBackupBusy(false)
  }
  useEffect(() => {
    if (needBackup && online)
      toast('Cadangan hari ini belum dibuat.', { id: 'backup', duration: 8000, action: { label: 'Cadangkan', run: backupFromReminder } })
  }, [needBackup, online]) // eslint-disable-line react-hooks/exhaustive-deps
  // Data server + catatan yang masih menunggu dikirim
  const view = useMemo(() => project(base, queue), [base, queue])

  const sortedAccounts = useMemo(
    () => [...view.accounts].sort(
      (x, y) => (x.kind === 'tunai' ? -1 : 0) - (y.kind === 'tunai' ? -1 : 0) || x.name.localeCompare(y.name)
    ),
    [view.accounts]
  )
  const accounts = sortedAccounts.filter((x) => !x.archived_at)
  const archived = sortedAccounts.filter((x) => x.archived_at)
  /* Daftar wallet stabil: Riwayat tetap ter-mount saat tab lain aktif, jadi props
     yang identitasnya berubah tiap render membuat daftar panjangnya ikut di-render. */
  const everyWallet = useMemo(() => [...accounts, ...archived], [sortedAccounts])

  const sortedTxs = useMemo(() => [...view.txs].sort(newestFirst), [view.txs])

  /* Siklus anggaran mengikuti tanggal gajian (`profiles.payday_day`).
     NULL/1 = bulan kalender, jadi pengguna lama tidak berubah perilaku.
     Dihitung tiap render supaya pergantian hari ikut terbaca. */
  const cycle = cycleFor(base.profile?.payday_day)
  const spent = useMemo(() => {
    const m = {}
    for (const t of view.txs) {
      if (t.kind === 'pengeluaran' && cycle.inCycle(t.occurred_on))
        m[t.category_id] = (m[t.category_id] ?? 0) + Number(t.amount)
    }
    return m
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.txs, cycle.start, cycle.end])

  /* Ringkasan untuk insight di layar pembuka berikutnya (lib/view/bootInsight.js). Disimpan di perangkat
     setelah data dimuat dan tiap berubah; ditunda supaya rentetan perubahan hanya menulis sekali. */
  useEffect(() => {
    if (!loaded) return
    const id = setTimeout(() => {
      saveBootInsight(userId, computeBootFacts({
        txs: view.txs, budgets: base.budgets, categories: base.categories, paydayDay: base.profile?.payday_day,
      }))
    }, 1500)
    return () => clearTimeout(id)
  }, [loaded, userId, view.txs, base.budgets, base.categories, base.profile?.payday_day])

  /* Tutup form Catat: bila dibuka dari "Tambah dana", kembali ke Tujuan tabungan
     (satu langkah riwayat); selain itu menutup panel seperti biasa. */
  const leaveTransfer = () => { if (goalExtra.current) history.back(); else close() }
  const close = () => { fromMenu.current = false; fromSearch.current = false; setPanel(null); setScanPrefill(null); setImportFile(null); setSaldoWallet(null); setSearchQuery(''); setCategoryPrefill(null); setWalletPrefill(null); setBudgetPrefill(null); setBatch(null); setDebtVoice(null) }
  const goBack = () => {
    if (fromMenu.current && menuExtra.current) history.back() // popstate mengembalikan ke menu
    else if (fromMenu.current) navTransition('back', () => setPanel('menu'))
    else if (fromSearch.current && menuExtra.current) history.back() // popstate mengembalikan ke Cari
    else if (fromSearch.current) { fromSearch.current = false; setPanel('cari') }
    else close()
  }
  /* Membuka hasil pencarian: tandai asalnya supaya back kembali ke Cari. */
  const openFromSearch = (t) => {
    fromSearch.current = true
    onEdit(t)
  }
   const saved = (flag) => {
    fromMenu.current = false
    fromSearch.current = false
    setPanel(null); setConfirmItem(null); setScanPrefill(null); setCategoryPrefill(null); setBatch(null); load()
    toast.success(flag === 'queued' ? 'Disimpan di HP, dikirim saat internet kembali.' : 'Tersimpan', { id: 'saved', duration: 2500 })
  }

  // Fitur yang butuh server
  const needOnline = (fn) => () => {
    if (!navigator.onLine) return setError('Fitur ini butuh internet.')
    setError('')
    fn()
  }

  const balanceOf = (id) => Number(everyWallet.find((a) => a.id === id)?.balance ?? 0)

  const remove = async (t) => {
   if (t.pending) { removeItem(userId, t.id); close(); return }
    if (!navigator.onLine) return setError('Menghapus transaksi butuh internet.')
          if (archived.some((w) => w.id === t.account_id || w.id === t.to_account_id))
      return setError('Transaksi ini memakai wallet yang diarsipkan. Pulihkan wallet dulu sebelum menghapusnya.')
    if (t.kind === 'pemasukan' && balanceOf(t.account_id) < t.amount)
      return setError('Tidak bisa menghapus: saldo wallet akan menjadi minus.')
    if (t.kind === 'transfer' && balanceOf(t.to_account_id) < t.amount)
      return setError('Tidak bisa menghapus: saldo wallet tujuan akan menjadi minus.')
    /* Hapus tanpa dialog, lalu tawarkan undo. Dialog konfirmasi untuk satu baris
       yang bisa dikembalikan hanya menambah gesekan; yang tidak bisa diurungkan
       (hapus semua data, keluar grup, arsip wallet) tetap memakai `ask()`. */
    const { error } = await supabase.from('transactions').delete().eq('id', t.id)
    if (error) return setError(error.message)
    close()
    load()
    toast('Transaksi dihapus', {
      id: `hapus:${t.id}`,
      duration: 6000,
      action: { label: 'Urungkan', run: () => undoRemove(t) },
    })
  }

  /* Urungkan hapus: baris yang sama disisipkan lagi lewat jalur insert biasa.
     `id` dan `created_at` dipertahankan supaya urutan daftar dan tautan yang
     menunjuk baris ini tidak berubah. Kalau gagal, pesannya ditampilkan — data
     memang sudah terhapus, jadi tidak ada status "setengah" yang menyamar. */
  const undoRemove = async (t) => {
    const payload = {
      id: t.id,
      kind: t.kind,
      account_id: t.account_id,
      to_account_id: t.to_account_id ?? null,
      category_id: t.category_id ?? null,
      amount: t.amount,
      note: t.note ?? null,
      occurred_on: t.occurred_on,
    }
    if (t.created_at) payload.created_at = t.created_at
    const { error } = await supabase.from('transactions').insert(payload)
    if (error) setError(`Gagal mengurungkan: ${error.message}`)
    load()
  }

  /* Aksi massal dari mode pilih di Riwayat. Aturannya sama dengan `remove()`
     satu baris: butuh internet, wallet arsip ditolak, dan saldo tidak boleh
     jadi minus (dihitung per wallet atas SELURUH pilihan sekaligus). Hasilnya
     `true` bila berhasil, `false` bila ditolak/gagal — Riwayat memakainya untuk
     menutup mode pilih. Permintaan dipecah per 50 id supaya URL tidak terlalu
     panjang. */
  const CHUNK = 50
  const chunks = (list) => Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK))
  const usesArchived = (t) => archived.some((w) => w.id === t.account_id || w.id === t.to_account_id)

  const bulkDelete = async (rows) => {
    if (!rows.length) return false
    if (!navigator.onLine) { setError('Menghapus transaksi butuh internet.'); return false }
    if (rows.some(usesArchived)) {
      setError('Ada transaksi yang memakai wallet yang diarsipkan. Pulihkan wallet dulu sebelum menghapusnya.')
      return false
    }
    for (const [id, d] of Object.entries(deleteEffects(rows))) {
      if (d < 0 && balanceOf(id) + d < 0) {
        setError('Tidak bisa menghapus: saldo wallet akan menjadi minus.')
        return false
      }
    }
    for (const ids of chunks(rows.map((t) => t.id))) {
      const { error } = await supabase.from('transactions').delete().in('id', ids)
      if (error) { setError(error.message); load(); return false }
    }
    load()
    toast(`${rows.length} transaksi dihapus`, {
      id: 'hapus:massal',
      duration: 6000,
      action: { label: 'Urungkan', run: () => undoRemoveMany(rows) },
    })
    return true
  }

  /* Urungkan hapus massal: baris disisipkan lagi dengan id & created_at yang
     sama (urutan lama), persis seperti `undoRemove` untuk satu baris. */
  const undoRemoveMany = async (rows) => {
    const payloads = [...rows]
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
      .map((t) => {
        const payload = {
          id: t.id,
          kind: t.kind,
          account_id: t.account_id,
          to_account_id: t.to_account_id ?? null,
          category_id: t.category_id ?? null,
          amount: t.amount,
          note: t.note ?? null,
          occurred_on: t.occurred_on,
        }
        if (t.created_at) payload.created_at = t.created_at
        return payload
      })
    for (const part of chunks(payloads)) {
      const { error } = await supabase.from('transactions').insert(part)
      if (error) { setError(`Gagal mengurungkan: ${error.message}`); break }
    }
    load()
  }

  /* Ganti kategori sekumpulan transaksi sekaligus. Tidak menyentuh saldo, jadi
     tidak ada pemeriksaan saldo/arsip. Urungkan mengembalikan kategori lama per
     kelompok (kategori lama bisa berbeda-beda antar baris). */
  const bulkCategory = async (rows, categoryId) => {
    if (!rows.length) return false
    if (!navigator.onLine) { setError('Mengubah transaksi butuh internet.'); return false }
    const next = categoryId || null
    const update = async (ids, value) => {
      for (const part of chunks(ids)) {
        const { error } = await supabase.from('transactions')
          .update({ category_id: value, updated_at: new Date().toISOString() }).in('id', part)
        if (error) return error
      }
      return null
    }
    const err = await update(rows.map((t) => t.id), next)
    if (err) { setError(err.message); load(); return false }
    load()
    const before = new Map()
    for (const t of rows) {
      const k = t.category_id ?? ''
      before.set(k, [...(before.get(k) ?? []), t.id])
    }
    toast(`Kategori ${rows.length} transaksi diubah`, {
      id: 'kategori:massal',
      duration: 6000,
      action: {
        label: 'Urungkan',
        run: async () => {
          for (const [k, ids] of before) {
            const e = await update(ids, k || null)
            if (e) { setError(`Gagal mengurungkan: ${e.message}`); break }
          }
          load()
        },
      },
    })
    return true
  }

  /* Duplikat: membuka form Catat dengan isi yang sama (tanggal hari ini), lewat
     jalur `prefill` yang sudah ada. Pengguna memeriksa lalu menyimpan sendiri. */
  const duplicateTx = (t) => {
    if (usesArchived(t)) return setError('Transaksi ini memakai wallet yang diarsipkan. Pulihkan wallet dulu sebelum menduplikatnya.')
    setScanPrefill({
      kind: t.kind,
      accountId: t.account_id,
      toId: t.to_account_id ?? '',
      categoryId: t.category_id ?? '',
      amount: t.amount,
      note: t.note ?? '',
      hint: 'Salinan transaksi. Periksa nominal dan tanggal sebelum menyimpan.',
    })
    setPanel('transaksi')
  }

  const onEdit = (t) => {
    if (!t.pending && !navigator.onLine) return setError('Mengubah transaksi butuh internet.')
    if (archived.some((w) => w.id === t.account_id || w.id === t.to_account_id))
      return setError('Transaksi ini memakai wallet yang diarsipkan. Pulihkan wallet dulu sebelum mengubahnya.')
    setEditTx(t)
    setPanel('edit')
  }

  const skipDue = async (r) => {
    if (!navigator.onLine) return setError('Fitur ini butuh internet.')
    if (!await ask('Lewati jadwal ini? Tidak ada transaksi yang dicatat.')) return
    const { error } = await supabase.rpc('skip_recurring', { p_id: r.id })
    if (error) setError(error.message)
    else load()
  }

    const signOut = async () => {
    const guest = isGuest(session.user)
    const ok = await ask(
      guest
        ? 'Kamu masuk sebagai tamu. Keluar akan menghapus semua datamu secara permanen dan tidak bisa dikembalikan. Kalau datamu penting, tautkan akun Google atau simpan cadangan dulu.'
        : queue.length > 0
          ? `Ada ${queue.length} catatan yang belum terkirim. Keluar akan menghapusnya dari HP ini.`
          : 'Kamu akan keluar dari akun di perangkat ini. Datamu tetap tersimpan di akunmu.',
      guest
        ? { title: 'Hapus data tamu?', confirm: 'Hapus & keluar', danger: true }
        : { title: 'Keluar?', confirm: 'Keluar', danger: true }
    )
    if (!ok) return
    /* Tamu tidak bisa kembali ke datanya: hapus dari server sebelum keluar. */
    if (guest) await supabase.rpc('wipe_my_data')
    if (queue.length > 0) clearQueue(userId)
    /* Notifikasi perangkat ini menulis ke akun yang sedang keluar; cabut dulu. */
    try { await disableNotifications({ supabase }) } catch { /* tetap keluar */ }
    await supabase.auth.signOut()
  }

  const total = accounts.reduce((s, a) => s + Number(a.balance), 0)

  const holdings = buildHoldings(view.investments, view.trades)
  const investTotal = totalOf(holdings)
  /* Bagian per grup dipakai dua kali: totalnya masuk Total Kekayaan, jumlahnya
     jadi keterangan "Bagianmu di N tabungan" di rincian. Grup yang sudah cair
     seluruhnya (nilai ≤ 0) tidak dihitung — sama dengan aturan `groupShare`. */
  const groupParts = Object.values(groupShares(base.gtx || [])).filter((v) => v > 0)
  const groupNow = groupParts.reduce((s, v) => s + v, 0)

  const wealthTotal = total + investTotal + groupNow
  /* Kekayaan bersih = aset bruto + piutang berjalan - sisa hutang. Tetap
     ditampilkan sebagai baris kedua: grafik `wealth_snapshots` hanya menyimpan
     saldo + investasi, jadi riwayat bersih belum bisa digambar jujur. */
  const wealthNet = netWorth(wealthTotal, view.debts || [])
  const wealthSeries = useMemo(() => {
    const todayKey = new Date().toLocaleDateString('en-CA')
    const rows = (base.snapshots || [])
      .filter((s) => s.day)
      .map((s) => ({ day: s.day, val: Number(s.saldo || 0) + Number(s.investasi || 0) + groupNow }))
    /* Titik hari ini selalu memakai angka hidup. Snapshot harian dibuat oleh job
       database (biasanya lewat tengah malam), jadi transaksi yang baru dicatat
       tidak akan terlihat di grafik sampai besok — dulu garisnya seperti "stuck"
       walau Total Kekayaan di atasnya sudah berubah. Kalau snapshot hari ini ada,
       nilainya diganti, bukan ditambah, supaya tidak ada dua titik tanggal sama. */
    const at = rows.findIndex((r) => r.day === todayKey)
    if (at >= 0) rows[at] = { day: todayKey, val: wealthTotal }
    else rows.push({ day: todayKey, val: wealthTotal })
    return rows.sort((a, b) => a.day.localeCompare(b.day)).slice(-8)
  }, [base.snapshots, groupNow, wealthTotal])

  const budgetMap = Object.fromEntries(
    base.budgets.map((b) => [b.category_id, { limit: Number(b.amount), spent: spent[b.category_id] ?? 0 }])
  )
  /* "Aman sampai gajian" hanya masuk akal kalau ada anggaran. Pengeluaran
     yang dihitung adalah yang punya baris anggaran, sama dengan total kartu. */
  const safe = safeToSpend(
    base.budgets.reduce((s, b) => s + Number(b.amount || 0), 0),
    base.budgets.reduce((s, b) => s + (spent[b.category_id] ?? 0), 0),
    cycle,
  )

  const today = new Date().toLocaleDateString('en-CA')
  const due = base.recurring.filter((r) => r.active && r.next_due <= today)
  const debtDue = (view.debts || []).filter((d) => {
    if (d.status === 'paid') return false
    if (!d.due_date) return false
    return d.due_date <= today
  }).sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''))

  const accName = Object.fromEntries(everyWallet.map((a) => [a.id, a.name]))
  const catName = Object.fromEntries(base.categories.map((c) => [c.id, c.name]))
  const catIcon = Object.fromEntries(base.categories.map((c) => [c.id, c.icon]))
  const invName = Object.fromEntries(base.investments.map((i) => [i.id, i.name]))
  /* Saldo per wallet untuk progres tujuan tabungan (sumber angka yang sama
     dengan Total Saldo). */
  const balances = Object.fromEntries(accounts.map((a) => [a.id, Number(a.balance) || 0]))
  /* Aturan merchant untuk catat cepat. 300 transaksi terakhir cukup dan
     menjaga perhitungan tetap murah di HP. */
  const rules = useMemo(() => learnRules(sortedTxs.slice(0, 300)), [sortedTxs])

  /* Saran dan perkiraan arus kas dihitung dari data yang sudah dimuat — tanpa
     query atau tabel baru. Keduanya fungsi murni, jadi hasilnya sama untuk data
     yang sama dan bisa diuji di `tests/test-insights.mjs` / `test-cashflow.mjs`. */
  const todayKey = new Date().toLocaleDateString('en-CA')
  const insights = useMemo(() => buildInsights({
    txs: view.txs,
    budgets: base.budgets,
    categories: base.categories,
    spent,
    cycle,
    safe,
    recurring: base.recurring,
    debts: view.debts || [],
    goals: base.goals,
    balances,
    paydayDay: base.profile?.payday_day ?? null,
    today: todayKey,
  }, new Date(), { fmt: masked ? maskedRupiah : rupiah, hidden: hiddenInsights }),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [view.txs, base.budgets, base.categories, base.recurring, view.debts, base.goals,
    balances, cycle.start, cycle.end, cycle.daysLeft, safe?.left, masked, hiddenInsights, spent, todayKey])

  const cashflow = useMemo(() => forecast({
    balance: total,
    recurring: base.recurring,
    debts: view.debts || [],
    budgets: base.budgets,
    spent,
    txs: view.txs,
    cycle,
    paydayDay: base.profile?.payday_day ?? null,
  }, new Date()),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [total, base.recurring, view.debts, base.budgets, spent, view.txs, cycle.start, cycle.end, todayKey])

  /* Pembagian tiga zona Ringkasan. Saran `urgent` naik ke zona "Hari ini"
     karena itu yang perlu ditindak sekarang; sisanya masuk tab "Saran" di
     kartu "Siklus ini". Dengan begitu tidak ada saran yang tampil dua kali. */
  const urgentInsights = insights.filter((i) => i.tone === 'urgent').slice(0, 2)
  const cycleInsights = insights.filter((i) => i.tone !== 'urgent')
  const hasCycle = base.budgets.length > 0 || cashflow.enough || insights.length > 0

  /* Ringkasan kecil di kartu profil: jumlah catatan dan sejak kapan mencatat */
  const profileSummary = useMemo(() => {
    const oldest = sortedTxs[sortedTxs.length - 1]?.occurred_on
    return {
      txs: view.txs.length,
      wallets: accounts.length,
      since: oldest ? new Date(oldest + 'T00:00:00').toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }) : null,
    }
  }, [sortedTxs, view.txs, accounts])
  const meta = session.user.user_metadata ?? {}
  const prof = base.profile
  const name = prof?.full_name || meta.full_name || session.user.email || 'Tamu'
  const avatar = prof?.avatar_url || meta.avatar_url

  const confirmTitle = confirmItem
    ? confirmItem.note || catName[confirmItem.category_id] ||
      (confirmItem.kind === 'pemasukan' ? 'pemasukan' : 'pengeluaran')
    : ''

  /* Panel Catat tidak menyebar dari FAB: tidak ada elemen asal yang diukur.
     Panelnya naik dari bawah layar (`anim-swipe`) seperti panel ubah transaksi,
     jadi `origin` sengaja tetap null. Jangan kembali ke reveal lingkaran
     `clip-path` — tepinya membuat pita raster sempat tergambar kosong. */
  const openAdd = () => {
    if (!loaded) return
    setScanPrefill(null)
    setPanel('transaksi')
  }

  /* Menu cepat tombol + (tahan): Scan struk membuka pemindai, tiga lainnya membuka
     form Catat dengan jenis yang sudah dipilih. `quiet` menyembunyikan catatan
     "Diisi otomatis" karena tidak ada yang diisi selain jenisnya. */
  const openQuick = (k) => {
    if (!loaded) return
    if (k === 'scan') { setScanPrefill(null); setPanel('scan'); return }
    setScanPrefill({ kind: k, quiet: true })
    setPanel('transaksi')
  }

  /* Perintah "buka menu …": pindah tab, buka panel Kelola, atau buka Pengaturan
     langsung di sub-halamannya. Membuka saja — tidak ada yang diubah. */
  const openVoiceMenu = (m) => {
    if (m.tab) { changeTab(m.tab); return }
    if (m.panel === 'menu') {
      menuY.current = 0
      setProfileOrigin(null)
      setProfileOriginEl(null)
      fromMenu.current = false
      setSettingsPage(m.page || null)
      setPanel('menu')
      return
    }
    if (m.panel === 'kelola') {
      kelolaTab.current = m.kelolaTab || 'wallet'
      setPanel('kelola')
      return
    }
    setPanel(m.panel)
  }

  /* Hasil mikrofon. Pertanyaan yang dikenal dijawab dengan kartu kecil, perintah catat membuka
     form Catat lewat jalur `prefill` yang sama dengan Duplikat dan Scan struk (tidak pernah
     langsung menyimpan), dan ucapan biasa tetap menjadi kata kunci Cari.

     Koreksi yang pernah diketuk pengguna diterapkan lebih dulu ("biri" → BRI), sehingga
     ucapan berikutnya tidak perlu diklarifikasi lagi. Nama yang ambigu/tak terbaca
     mengembalikan kartu berisi chip pilihan (`kind: 'clarify'`). */
  const onVoice = async (t) => {
    /* Pengguna TIDAK wajib menyebut "Hai Avara": semua ucapan lewat jalur lokal dulu, dan AI hanya
       dipanggil bila tak ada yang memahaminya (lihat `aiRoute`). Kalaupun disebut, kata pemanggil
       dibuang lebih dulu supaya tidak ikut masuk ke catatan atau kata kunci Cari. */
    const { wake, text: spoken } = splitWake(t)
    /* Kosakata bersama diperbarui di latar belakang (maksimal sehari sekali, tanpa menunggu). */
    const kamus = readKamus()
    if (kamusStale(kamus) && navigator.onLine) refreshKamus((fn) => supabase.rpc(fn))
    if (wake && !spoken) {
      setVoiceAnswer({ title: 'Avara AI', value: 'Aku mendengarkan', detail: `Lanjutkan kalimatnya, mis. "${VOICE_EXAMPLE}".` })
      return
    }
    const said = applyAliases(spoken, readAliases(userId), { accounts, categories: base.categories }).text

    /* Perintah buka menu dikenali lokal (tanpa AI/token), sebelum pertanyaan dan
       catatan — "buka menu anggaran" bukan pertanyaan anggaran. */
    const menu = parseMenuVoice(said)
    if (menu) { setVoiceAnswer(null); openVoiceMenu(menu); return }

    const a = askVoice(said, {
      accounts,
      categories: base.categories,
      txs: view.txs,
      budgets: base.budgets,
      payday: base.profile?.payday_day,
      debts: view.debts || [],
      goals: base.goals || [],
      recurring: base.recurring || [],
      investments: view.investments || [],
      trades: view.trades || [],
      gtx: base.gtx || [],
      balances,
    }, undefined, voiceAnswer?.follow)
    if (a?.kind === 'newCategory') {
      setCategoryPrefill({ name: a.name, kind: a.categoryKind || 'pengeluaran' })
      setVoiceAnswer(null)
      setPanel('kategori')
      return
    }
    if (a?.kind === 'newWallet') {
      setWalletPrefill({ name: a.name, kind: a.walletKind || 'bank' })
      setVoiceAnswer(null)
      setPanel('wallet')
      return
    }
    if (a?.kind === 'newBudget') {
      setBudgetPrefill({ name: a.name, amount: a.amount })
      setVoiceAnswer(null)
      setPanel('anggaran')
      return
    }
    if (a?.kind === 'editTx') {
      setVoiceAnswer(null)
      onEdit(a.tx)
      return
    }
    if (a) { setVoiceAnswer(a); return }

    const d = parseDebtVoice(said, { accounts, debts: view.debts || [] })
    if (d) {
      if (d.kind === 'debtCreate' || d.kind === 'debtPay') {
        setFocusDebt(null)
        setVoiceAnswer(null)
        setDebtVoice(d)
        setPanel('hutang-piutang')
        return
      }
      setError(d.error)
      return
    }

    const vctx = { accounts, categories: base.categories, rules, lastAccountId: sortedTxs[0]?.account_id }
    const vctxWithDebts = (c) => ({ ...c, debts: view.debts || [] })
    const today = new Date().toLocaleDateString('en-CA')
    const b = parseVoiceBatch(said, vctx, today)
    if (b) {
      if (b.kind === 'batch') { setBatch(b); setVoiceAnswer(null); setPanel('batch'); return }
      if (b.kind === 'clarify') { setVoiceAnswer(b); return }
      setError(b.error)
      return
    }

    const r = parseVoice(said, vctx, today)
    if (r.kind === 'clarify') { setVoiceAnswer(r); return }
    if (r.kind === 'error') { setError(r.error); return }
    if (r.kind !== 'search') { setScanPrefill(r.prefill); setPanel('transaksi'); return }

    /* Dipahami di HP sebelum AI, tanpa token dan tanpa internet (juga bila AvaraAI dimatikan):
       1. kalimat serupa yang pernah kamu simpan,
       2. peran kata: kata kunci jenis (beli, gaji), kata → kategori milikmu, dan kosakata bersama
          (kopi → Makan & Minum); nominal, tanggal, wallet, dan catatan dibaca parser biasa.
       Form tetap terbuka untuk diperiksa; koreksimu di form memperbarui pelajarannya. */
    if (needsNiat(said, r, { wake: true })) {
      const memo = recallLesson(said, readLessons(userId), vctx, today)
      const guess = memo ? null : guessLocal(said, { words: readWords(userId), kamus, wake, anywhere: true }, vctx, today)
      const hit = memo?.prefill ?? (guess && withLearn(guess.prefill, said, vctxWithDebts(vctx), today))
      if (hit) {
        noteHit(userId)
        setVoiceAnswer(null)
        setScanPrefill(hit)
        setPanel('transaksi')
        return
      }
    }

    /* Tidak dikenali parser lokal, pelajaran, maupun kebiasaan suara: baru sekarang AI dilibatkan,
       bila ucapannya layak (`needsNiat`: ada nominal, perintah buat data, atau kalimat hutang) dan
       AvaraAI menyala. Selain itu pencarian berjalan seperti biasa (tanpa token).
       Gagal/timeout/tak masuk akal → kembali ke pencarian; pesan hanya muncul bila pengguna
       memang menyapa AvaraAI, selebihnya diam-diam (ia tidak merasa memanggil AI). */
    const route = aiRoute({ wake, enabled: aiOn(), text: said, result: r })
    if (route === 'local') { showCari(r.query, spoken); return }
    if (route === 'off') {
      setVoiceAnswer({
        title: 'Avara AI mati',
        value: 'Belum diaktifkan',
        detail: 'Nyalakan di Profil → Pengaturan → Avara AI, atau ucapkan perintah catat seperti biasa.',
      })
      return
    }

    const seq = ++niatSeq.current
    setVoiceAnswer({
      title: 'Memahami ucapan',
      value: 'Sebentar…',
      detail: 'Menerjemahkan kalimat ke isian form.',
    })
    const n = await askNiat(said, vctx, today, (body) =>
      supabase.functions.invoke('paham', { body }).then(({ data, error }) => {
        if (error) throw error
        return data
      }))
    if (seq !== niatSeq.current) return
    setVoiceAnswer(null)

    if (n?.kind === 'catat') {
      /* Pola kalimat dibawa di prefill; baru diingat setelah form ini disimpan. */
      setScanPrefill(withLearn(n.prefill, said, vctxWithDebts(vctx), today))
      setPanel('transaksi')
      return
    }
    if (n?.kind === 'debtCreate' || n?.kind === 'debtPay') {
      setFocusDebt(null)
      setDebtVoice(n)
      setPanel('hutang-piutang')
      return
    }
    if (n?.kind === 'newCategory') {
      setCategoryPrefill({ name: n.name, kind: n.categoryKind || 'pengeluaran' })
      setPanel('kategori')
      return
    }
    if (n?.kind === 'newWallet') {
      setWalletPrefill({ name: n.name, kind: n.walletKind || 'bank' })
      setPanel('wallet')
      return
    }
    if (n?.kind === 'newBudget') {
      setBudgetPrefill({ name: n.name, amount: n.amount })
      setPanel('anggaran')
      return
    }
    if (n?.kind === 'error') { setError(n.error); return }
    if (n?.kind === 'unsupported') {
      if (!wake) { showCari(r.query, spoken); return }
      setVoiceAnswer({
        title: 'Avara AI',
        value: 'Belum bisa membantu',
        detail: 'Aku membantu mencatat transaksi, hutang/piutang, serta membuat kategori, wallet, dan anggaran. Untuk transaksi sebutkan juga nominalnya.',
      })
      return
    }
    /* AvaraAI dipanggil tetapi tidak menghasilkan isian yang bisa dipakai (jaringan, kunci, atau
       keluaran tidak masuk akal): beri tahu, lalu tampilkan pencarian seperti biasa. */
    if (wake) toast.info('Avara AI belum bisa memahami kalimat ini, jadi ditampilkan sebagai pencarian.', { id: 'avaraai-fail', duration: 4000 })
    showCari(r.query, spoken)
  }

  /* Ketukan chip klarifikasi: koreksi diingat untuk ucapan berikutnya, lalu pilihan
     itu langsung dipakai (jawabannya sudah dihitung / prefill-nya sudah siap).
     "Tetap catat" pada klarifikasi catat membuka form apa adanya. */
  const pickVoice = (opt) => {
    const a = voiceAnswer
    setVoiceAnswer(null)
    if (!a) return
    if (a.kind === 'deleteTx') {
      if (opt?.id === 'hapus') remove(a.tx)
      return
    }
    if (a.kind === 'txPick') {
      if (opt?.answer) setVoiceAnswer(opt.answer)
      return
    }
    if (a.batch) {
      if (opt) { saveAlias(userId, a.heard, opt.kind, opt.id); onVoice(a.text) }
      return
    }
    if (!opt) {
      if (a.prefill) { setScanPrefill(a.prefill); setPanel('transaksi') }
      return
    }
    saveAlias(userId, a.heard, opt.kind, opt.id)
    if (opt.answer?.kind === 'editTx') { onEdit(opt.answer.tx); return }
    if (opt.answer) { setVoiceAnswer(opt.answer); return }
    if (opt.prefill) { setScanPrefill(opt.prefill); setPanel('transaksi') }
  }

  /* Pencarian suara: ada hasil → kartu ringkas (ucapan, filter, jumlah, tiga teratas); tanpa hasil
     atau tanpa kata kunci → panel Cari seperti dulu, karena panel itulah yang menampilkan keadaan
     kosong, saran, dan hasil yang mirip. */
  const showCari = (query, heard) => {
    const a = cariAnswer(query, { txs: sortedTxs, trades: view.trades, investments: view.investments, accName, catName, heard })
    if (a) { setVoiceAnswer(a); return }
    setSearchQuery(query)
    setPanel('cari')
  }
  /* Tombol di kartu hasil pencarian: buka panel Cari penuh, atau dengarkan lagi (seperti ketuk singkat). */
  const actVoice = (act) => {
    const a = voiceAnswer
    setVoiceAnswer(null)
    if (!a) return
    if (act.id === 'open') { setSearchQuery(a.query); setPanel('cari'); return }
    if (act.id === 'again') { startVoice(null); tapVoice() }
  }

  /* Panel impor dibuka dari menu Kelola, atau langsung dengan sebuah berkas
     kalau pengguna memilih file dari luar (mis. hasil unduhan bank). */
  const openImport = (file = null) => {
    if (!loaded) return
    setImportFile(file)
    setPanel('impor')
  }

  /* Ekspor dari Pengaturan → Impor, ekspor & cadangan: seluruh transaksi, tanpa
     filter. Lembar unduh di Riwayat tetap ada dan mengikuti bulan serta filter
     yang sedang tampil. Galat dilempar ke pemanggil (Settings) untuk ditampilkan. */
  const exportAll = async (kind) => {
    const countInv = localStorage.getItem('avara:inv:count') !== 'off'
    if (kind === 'pdf') {
      const { buildStatement } = await import('../lib/impor/statement')
      await buildStatement({
        includeInvest: countInv, liveGroup: groupNow, all: true,
        month: new Date().toLocaleDateString('en-CA').slice(0, 7) + '-01',
        userName: name, userEmail: session.user.email, txs: sortedTxs, trades: view.trades,
        investments: view.investments, wallets: everyWallet, openings: base.openings,
        categories: base.categories, liveSaldo: total, liveInvest: investTotal,
      })
      return
    }
    const items = [
      ...sortedTxs.map((t) => ({ ...t, type: t.kind })),
      ...(countInv ? view.trades.map((t) => ({ ...t, type: 'investasi' })) : []),
    ]
    if (items.length === 0) throw new Error('Belum ada transaksi untuk diekspor')
    downloadCsv('riwayat-lintas-bulan.csv', CSV_HEADER, csvRows(items, { cat: catName, wallet: accName, inv: invName }))
    toast.success(`${items.length} transaksi diekspor`, { id: 'csv', duration: 2500 })
  }

  /* "Sisihkan" = transfer dari wallet lain ke wallet tujuan. Form Catat yang
     sudah ada dipakai ulang lewat prefill, jadi tidak ada form transfer kedua
     yang harus dijaga sinkron. */
  const openGoalTransfer = (goal) => {
    if (!goal) return
    const from = accounts.find((a) => a.id !== goal.account_id && a.kind === 'tunai')
      ?? accounts.find((a) => a.id !== goal.account_id)
    if (!from) return setError('Butuh wallet lain untuk menyisihkan dana ke tujuan ini.')
    /* Dibuka dari dalam Tujuan tabungan: dorong entri riwayat supaya back
       kembali ke Tujuan (lihat `goalExtra`). */
    if (panelNow === 'tujuan' && layerPushed.current && !goalExtra.current) {
      goalExtra.current = true
      pushLayer('transaksi', 'panel')
    }
    setScanPrefill({
      kind: 'transfer',
      accountId: from.id,
      toId: goal.account_id,
      note: `Sisihkan · ${goal.name}`,
      hint: `Sisihkan ke tujuan "${goal.name}". Periksa nominal sebelum menyimpan.`,
    })
    setPanel('transaksi')
  }

  /* Aksi saran memakai jalur yang sudah ada: panel yang sama, alur konfirmasi
     tagihan yang sama, dan prefill transfer tujuan yang sama. Tidak ada layar
     baru yang harus dijaga sendiri. */
  const runInsight = (item) => {
    const action = item?.action
    if (!action) return
    if (action.kind === 'panel') return setPanel(action.panel)
    if (action.kind === 'search') {
      setSearchQuery(action.query || '')
      return setPanel('cari')
    }
    if (action.kind === 'transfer') {
      close()
      return openGoalTransfer(action.goal)
    }
    if (action.kind === 'due') {
      if (!navigator.onLine) return setError('Mencatat tagihan butuh internet.')
      setConfirmItem(action.item)
      return setPanel('konfirmasi')
    }
  }

  /* Map dibersihkan dari siklus lama saat ditulis, supaya localStorage tidak
     menumpuk entri yang tidak akan pernah dicocokkan lagi. */
  const dismissInsight = (id) => {
    setHiddenInsights((prev) => {
      const next = {}
      for (const [key, start] of Object.entries(prev)) if (start === cycle.start) next[key] = start
      if (id) next[id] = cycle.start
      writeHiddenInsights(userId, next)
      return next
    })
  }

  /* Notifikasi hanya bisa DIKETUK, tidak dibalas (Chrome Android tidak
     merender aksi teks). Dua jalur masuk ke sheet Catat cepat:
     - aplikasi sudah terbuka → service worker mengirim pesan `avara-catat`;
     - aplikasi belum terbuka → SW membuka `/?catat=1`, dibaca di sini.
     Query selalu dibersihkan supaya reload tidak membuka sheet lagi. */
  useEffect(() => {
    if (!loaded) return
    const wanted = () => {
      if (panelNow) {
        toast('Tutup panel yang sedang terbuka dulu untuk mencatat cepat.')
        return
      }
      setScanPrefill(null)
      setPanel('catat-cepat')
    }

    const params = new URLSearchParams(location.search)
    if (params.get('catat') === '1') {
      params.delete('catat')
      const qs = params.toString()
      history.replaceState(history.state, '', location.pathname + (qs ? `?${qs}` : '') + location.hash)
      wanted()
    }

    const sw = navigator.serviceWorker
    if (!sw) return
    const onMessage = (e) => { if (e.data?.type === 'avara-catat') wanted() }
    sw.addEventListener('message', onMessage)
    return () => sw.removeEventListener('message', onMessage)
  }, [loaded, panelNow])
  // Ukur lingkaran avatar saat diketuk (foto di Dock, atau baris profil di Rail): pusat +
  // radiusnya jadi asal animasi jeli panel Pengaturan. Pengukuran gagal → origin null →
  // panel naik dari bawah, jadi panel tetap selalu muncul.
  const openSettings = (el) => {
    if (!loaded) return
    menuY.current = 0
    setSettingsPage(null)
    const r = el?.getBoundingClientRect?.()
    const ok = r && r.width > 0
    setProfileOrigin(ok
      ? { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }
      : null)
    // Elemen avatar dipakai ulang saat menutup supaya lingkarannya berakhir
    // tepat di posisi foto terbaru (posisi bisa bergeser sejak dibuka).
    setProfileOriginEl(ok ? el : null)
    setPanel('menu')
  }

  /* Lingkaran dari foto Dock/Rail berlaku untuk seluruh tumpukan Pengaturan (menu + halaman yang
     dibuka darinya), jadi menutup dari mana pun menyusut kembali ke foto. Cari dan Scan punya
     Modal sendiri (kunci berbeda) dan tidak memakai asal ini. */
  const fromBubble = panel !== 'cari' && panel !== 'scan'

  const OfflineNote = () => (
    <div className={card + ' mt-4'}>
      <p className="text-sm text-muted">Bagian ini butuh internet. Sambungkan lagi untuk melihatnya.</p>
    </div>
  )


  const recent = groupByDay(sortedTxs.slice(0, Number(sizeOf(layout, 'terbaru')) || 5))

  /* ===== Kartu Ringkasan yang bisa diatur =====
     `renderWidget` menggambar satu kartu; urutan, ukuran, dan tumpukannya
     diputuskan `plan()` di lib/ringkasan.js. Kartu tanpa data (mis. Hutang saat
     belum ada hutang) tidak masuk `avail`, jadi tidak muncul dan tidak ikut
     mode atur. */
  const hasDebtCard = (view.debts || []).some((d) => (d.type === 'piutang' || d.type === 'hutang') && d.status !== 'paid')
  const avail = new Set([
    'kekayaan', 'terbaru',
    ...(hasCycle ? ['siklus'] : []),
    ...(hasDebtCard ? ['hutang'] : []),
    ...(base.goals.length > 0 ? ['tujuan'] : []),
    ...(groupParts.length > 0 ? ['bersama'] : []),
  ])
  const lay = plan(layout, avail, editing)
  const stackReady = STACKABLE.filter((id) => avail.has(id) && !layout.hidden.includes(id)).length >= 2
  const rows = editing ? [] : toRows(lay.shown)
  const movable = new Set(lay.shown.map((it) => it.id))

  const renderDebts = () => {
    const debts = view.debts || []
    const piutang = debts.filter(d => d.type === 'piutang' && d.status !== 'paid')
    const hutang = debts.filter(d => d.type === 'hutang' && d.status !== 'paid')
    const totalPiutang = piutang.reduce((s, d) => s + Number(d.remaining || 0), 0)
    const totalHutang = hutang.reduce((s, d) => s + Number(d.remaining || 0), 0)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const overdue = [...piutang, ...hutang].filter(d => {
      if (!d.due_date) return false
      const [y, m, dd] = String(d.due_date).split('-').map(Number)
      const due = new Date(y, m - 1, dd)
      return due < today
    })
    if (piutang.length === 0 && hutang.length === 0) return null
    return (
      <section role="button" tabIndex={0} aria-label="Buka hutang dan piutang"
               className={card + ' cursor-pointer border-brand-300'}
               onClick={() => setPanel('hutang-piutang')}
               onKeyDown={(e) => {
                 if (e.key === 'Enter' || e.key === ' ') {
                   e.preventDefault()
                   setPanel('hutang-piutang')
                 }
               }}>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className={EYEBROW}>Hutang & Piutang</div>
            <h2 className="m-0 text-base font-extrabold">Ringkasan</h2>
          </div>
          {overdue.length > 0 && (
            <span className="shrink-0 rounded-full bg-[var(--alert-bg)] px-2.5 py-1 text-[11px] font-extrabold text-neg">
              {overdue.length} jatuh tempo
            </span>
          )}
          <Icon name="chevron-right" size={14} className="mt-1 shrink-0 text-muted" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-line bg-white p-2.5">
            <div className="text-[11px] text-muted">Piutang</div>
            <div className="mt-0.5 text-sm font-extrabold text-pos">{rupiah(totalPiutang)}</div>
            <div className="text-[10px] text-muted">{piutang.length} item</div>
          </div>
          <div className="rounded-xl border border-line bg-white p-2.5">
            <div className="text-[11px] text-muted">Hutang</div>
            <div className="mt-0.5 text-sm font-extrabold text-neg">{rupiah(totalHutang)}</div>
            <div className="text-[10px] text-muted">{hutang.length} item</div>
          </div>
        </div>
      </section>
    )
  }

  const renderWidget = (id, size) => {
    switch (id) {
      case 'siklus':
        /* Tanpa judul zona: judulnya membuat kartu ini lebih rendah dari kartu lain
           di tumpukan. Kartunya langsung (bukan dibungkus <section>) supaya `mt-3`
           kartu ikut dinolkan oleh `[&>*]:!mt-0` di tumpukan dan baris Ringkasan. */
        return (
            <CycleCard insightCount={cycleInsights.length}
              panels={{
                anggaran: (
                  <BudgetCard embedded budgets={base.budgets} spent={spent} categories={base.categories}
                              cycle={cycle} safe={safe}
                              onEdit={needOnline(() => setPanel('anggaran'))} />
                ),
                'arus-kas': cashflow.enough
                  ? (
                    <CashflowCard embedded forecast={cashflow} onOpen={() => setPanel('arus-kas')} />
                  )
                  : (
                    <p className="m-0 rounded-2xl border border-dashed border-line bg-white p-4 text-[13px] text-muted">
                      Belum cukup data untuk memperkirakan arus kas. Catat beberapa transaksi dulu.
                    </p>
                  ),
                saran: cycleInsights.length > 0
                  ? (
                    <InsightCard embedded insights={cycleInsights} onAction={runInsight}
                                 onOpen={() => setPanel('saran')} />
                  )
                  : (
                    <p className="m-0 rounded-2xl border border-line bg-white p-4 text-[13px] text-muted">
                      Tidak ada saran lain untuk siklus ini. Semua aman.
                    </p>
                  ),
              }} />
        )
      case 'kekayaan':
        /* Tanpa judul zona: kartunya sudah menulis "Total Kekayaan" sendiri. */
        return (
          <WealthHero series={wealthSeries} total={wealthTotal} net={wealthNet.net}
                      saldo={total} investTotal={investTotal} groupNow={groupNow}
                      compact={size === 'compact'} onDetail={() => setPanel('kekayaan')} />
        )
      case 'hutang':
        return renderDebts()
      case 'tujuan':
        return (
          <GoalCard goals={base.goals} balances={balances} wallets={accounts}
                    onOpen={() => setPanel('tujuan')} onTransfer={openGoalTransfer} />
        )
      case 'bersama':
        return (
          <button type="button" onClick={() => setPanel('bersama')} aria-label="Buka tabungan bersama"
                  className="flex w-full cursor-pointer items-center gap-3 rounded-card border border-line bg-white p-4 text-left">
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Tabungan Bersama</span>
              <span className="mt-1 block text-lg font-extrabold lg:text-2xl">{maskedRupiah(groupNow)}</span>
              <span className="mt-0.5 block text-[12px] text-muted">Bagianmu di {groupParts.length} tabungan</span>
            </span>
            <Icon name="chevron-right" size={18} />
          </button>
        )
      case 'terbaru':
        return (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <section className={card + ' hidden md:block'}>
              <h2 className="m-0 mb-1 font-bold">Wallet</h2>
              {accounts.map((a) => (
                <div key={a.id} className="flex items-center justify-between border-t border-line py-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-600">
                      {a.name[0]?.toUpperCase()}
                    </span>
                    <div>
                      <div className="text-sm font-bold">{a.name}</div>
                      <div className="text-xs text-muted">{KIND_LABEL[a.kind]}</div>
                    </div>
                  </div>
                  <b>{rupiah(a.balance)}</b>
                </div>
              ))}
            </section>

            <section className={card + ' !py-3'}>
              <div className="flex items-center justify-between pb-1 pt-2">
                <h2 className="m-0 font-bold">Transaksi terbaru</h2>
                <button className="cursor-pointer text-[13px] font-bold text-brand-600" onClick={() => changeTab('riwayat')}>
                  Lihat semua
                </button>
              </div>
              {recent.length === 0 && <p className="text-sm text-muted">Belum ada transaksi.</p>}
              {recent.map((g) => (
                <div key={g.date} className="mt-3">
                  <div className="text-[12px] font-bold text-muted">{dayLabel(g.date)}</div>
                  <div className="[&>*:first-child]:border-t-0">
                    {g.rows.map((t) => (
                      <TxRow key={t.id} x={t} accName={accName} catName={catName} catIcon={catIcon} onOpen={onEdit} />
                    ))}
                  </div>
                </div>
              ))}
            </section>
          </div>
        )
      default:
        return null
    }
  }

  const renderItem = (it) => it.kind === 'stack'
    ? (
      <CardStack label="Siklus ini, hutang, dan tujuan"
                 slides={it.ids.map((id) => ({ id, label: WIDGETS[id].label, node: renderWidget(id, 'full') }))} />
    )
    : renderWidget(it.id, it.size)

  /* ===== Geser kiri/kanan di area konten = pindah menu =====
     Logika gesturnya di `lib/swipe.js` (`attachSwipe`) — dipasang di wadah tab,
     jadi header, tombol Cari/Scan/Kelola, dan dock tidak pernah ikut. Kelas
     `.swipe-area` (touch-action: pan-y) dilepas saat panel terbuka: panel Catat
     punya pager horizontal sendiri, dan semua `Modal` sudah `data-no-swipe`.
     Pindahnya lewat `changeTab`, jadi arah animasi + posisi gulir per tab sama
     dengan dock. */
  const swipeRef = useRef(null)
  useEffect(() => {
    const el = swipeRef.current
    if (!el) return
    return attachSwipe(el, {
      blocked: () => !!panelNow || editing,
      onIntent: (step) => {
        const next = neighbor(NAV_KEYS, tab, step)
        if (next) changeTab(next)
      },
    })
  }, [tab, panelNow, editing, changeTab])

  return (
    <div>
      <Rail tab={tab} onTab={changeTab} name={name} avatar={avatar} onSettings={openSettings} />

      <div className="mx-auto w-full max-w-[1100px] px-3 pb-[calc(9rem+env(safe-area-inset-bottom))] pt-0 lg:mx-0 lg:ml-[272px] lg:px-8 lg:pb-12 lg:pt-6">
        {/* HP: header menempel di atas saat gulir (latar --base opak, z-30 di bawah dock z-40 dan
            Modal z-50). Laptop tetap statis. Foto profil tidak ada di header: ia jadi tombol
            Pengaturan di Dock (HP) / Rail (laptop). Kolom Cari (`fold`) ikut terlipat saat header
            kecil dan digantikan ikon cari di kanan baris aksi (slot `right`, muncul lewat
            `data-mini` dari OneHeader). */}
        {!isDesktop ? (
        <>
          <OneHeader
            windowScroll
            viewKey={tab}
            title={TITLES[tab] ?? ''}
            subtitle={tab === 'ringkasan' ? `${greet()}, ${name}` : null}
            right={(
              <button type="button" disabled={!loaded} onClick={() => { if (voice.on) voice.cancel(); setPanel('cari') }} aria-label="Cari transaksi"
                      className={ICON_BTN + ' hdr-pop'}>
                <Icon name="search" size={20} />
              </button>
            )}
            fold={(
              <div className="voice-shell mb-3 h-14 rounded-full">
                <div className="flex h-full items-center rounded-full bg-white pl-1 pr-1.5">
                  <button type="button" disabled={!loaded} onClick={() => { if (voice.on) voice.cancel(); setPanel('cari') }} aria-label="Cari transaksi"
                          className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-full pl-4 text-left text-[16px] text-muted disabled:cursor-not-allowed disabled:opacity-60">
                    <Icon name="search" size={20} />
                    <span className="truncate">Cari transaksi</span>
                  </button>
                </div>
              </div>
            )}
          />
        </>
        ) : (
        <header className="sticky top-0 z-30 -mx-3 flex items-center justify-between gap-3 bg-[var(--base)] px-3 pb-2 pt-[max(1.5rem,env(safe-area-inset-top))] lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:pb-0 lg:pt-0">
          <div>
            <div className="text-sm text-muted">{greet()},</div>
            <h1 className="m-0 text-[26px] font-extrabold">{name}</h1>
          </div>
          {/* Laptop: Pengaturan (profil + Kelola) dibuka dari baris profil di Rail. */}
          <div className="flex shrink-0 items-center gap-2.5">
            <button className={btn2 + ' !px-3'} disabled={!loaded} onClick={() => setPanel('cari')} aria-label="Cari transaksi">
              <Icon name="search" size={18} />
            </button>
            <button className={btn2 + ' !px-4'} disabled={!loaded}
                    onClick={() => { setScanPrefill(null); setPanel('scan') }} aria-label="Scan struk">
              <Icon name="camera" size={18} /><span>Scan</span>
            </button>
            <button className={btn + ' whitespace-nowrap'} disabled={!loaded} onClick={openAdd}>
              <Icon name="plus" size={18} />Catatan Transaksi
            </button>
          </div>
        </header>
        )}

        <DataStatus online={online} count={queue.length} cachedAt={cachedAt} syncing={syncing}
                    onSync={syncNow} onReload={load} />

<div ref={swipeRef} className={'-mx-3 overflow-x-clip px-3 lg:-mx-8 lg:px-8' + (panelNow ? '' : ' swipe-area')}>
        {/* `overflow-x: clip` (bukan `hidden`): menggeser konten 16 px tidak
            boleh memunculkan scrollbar horizontal — di desktop scrollbar klasik
            itu memicu reflow. `clip` tidak membuat scroll container, jadi
            `position: sticky` di dalam tab tetap bekerja. */}
        {mounted.includes('riwayat') && (
          <div hidden={tab !== 'riwayat'} className={tab === 'riwayat' ? tabAnim : undefined}>
            <Riwayat liveGroup={groupNow} onEdit={onEdit} onBulkDelete={bulkDelete} onBulkCategory={bulkCategory} onDuplicate={duplicateTx} userName={name} userEmail={session.user.email} categories={base.categories} wallets={everyWallet} investments={view.investments}
                     trades={view.trades} txs={sortedTxs} openings={base.openings}
                     liveSaldo={total} liveInvest={investTotal} />
          </div>
        )}

        {mounted.includes('investasi') && (
          <div hidden={tab !== 'investasi'} className={tab === 'investasi' ? tabAnim : undefined}>
            <Investasi userId={userId} holdings={holdings} wallets={accounts} snapshots={base.snapshots} online={online} reload={load} />
          </div>
        )}

        {tab === 'ringkasan' && (
          <div className={tabAnim}>
            {/* Mode atur: bilah di paling atas (tidak menempel), dan kartu "Hari ini"
                disembunyikan sementara — isinya tidak bisa diatur, hanya mendorong
                daftar yang sedang diurutkan ke bawah. */}
            {editing && <EditBar onDone={() => setEditing(false)} />}

            {!editing && (queue.length > 0 || due.length > 0 || debtDue.length > 0 || urgentInsights.length > 0) && (
              <section className="mt-5">
                <h2 className={ZONE}>Hari ini</h2>

                {urgentInsights.length > 0 && (
                  <div className="mt-2 overflow-hidden rounded-2xl border border-line bg-white [&>button+button]:border-t [&>button+button]:border-line">
                    {urgentInsights.map((item) => (
                      <button key={item.id} type="button" onClick={() => runInsight(item)}
                              className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left active:brightness-95">
                        <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-neg" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-bold leading-snug">{item.title}</span>
                          <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">{item.body}</span>
                        </span>
                        <Icon name="chevron-right" size={12} className="mt-1 shrink-0 text-muted" />
                      </button>
                    ))}
                  </div>
                )}

                <PendingCard items={queue} accName={accName} catName={catName} invName={invName} online={online}
                             onSyncNow={() => syncQueue(userId).then(load)}
                             onRetry={(id) => { retryItem(userId, id); syncQueue(userId).then(load) }}
                             onRemove={(id) => removeItem(userId, id)} />

                <DueCard items={due} debts={debtDue} catName={catName} catIcon={catIcon}
                         onConfirm={(r) => needOnline(() => { setConfirmItem(r); setPanel('konfirmasi') })()}
                         onSkip={skipDue}
                         onPayDebt={(d) => needOnline(() => { setFocusDebt(d); setPanel('hutang-piutang') })()} />
              </section>
            )}

            {/* Kartu yang bisa diatur. Judul zona ("Siklus ini") ikut kartunya,
                jadi tetap masuk akal setelah urutan diubah. Di mode atur kartu
                diganti daftar baris (pegangan seret, sakelar, ukuran). */}
            {editing && (
              <>
                <EditList items={lay.shown}
                          onMoveTo={(id, to) => changeLayout((l) => moveTo(l, id, to, movable))}
                          onMove={(id, dir) => changeLayout((l) => moveWidget(l, id, dir, movable))}
                          onSize={(id, v) => changeLayout((l) => setSize(l, id, v))}
                          onHide={(id) => changeLayout((l) => toggleHidden(l, id))} />
                <EditStack stack={layout.stack} stackReady={stackReady}
                           onStack={(on) => changeLayout((l) => setStack(l, on))} />
              </>
            )}

            {rows.map((row) => {
              const lead = row.items[0]
              const key = row.items.map((it) => (it.kind === 'stack' ? 'stack' : it.id)).join('+')
              const first = lead.kind === 'stack' ? lead.ids[0] : lead.id
              const gap = first === 'siklus' || first === 'kekayaan' ? 'mt-6' : 'mt-4'

              if (row.items.length === 2) {
                return (
                  <div key={key} className="mt-4 grid grid-cols-2 gap-3 lg:gap-4">
                    {row.items.map((it) => (
                      <div key={it.id} className="flex min-w-0">{renderWidget(it.id, it.size)}</div>
                    ))}
                  </div>
                )
              }

              return <div key={key} className={gap + ' [&>*]:!mt-0'}>{renderItem(lead)}</div>
            })}

            {editing ? (
              <>
                <HiddenTray ids={lay.hidden} onShow={(id) => changeLayout((l) => toggleHidden(l, id))} />
                <EditReset canReset={!isDefault(layout)} onReset={() => changeLayout(() => defaultLayout())} />
              </>
            ) : <EditEntry onClick={() => setEditing(true)} />}
          </div>
        )}
      </div>
</div>
      {NAVDEBUG && <NavDebug />}
      <Dock tab={tab} onTab={changeTab} onAdd={openAdd} onQuick={openQuick} onSettings={openSettings}
            avatar={avatar} name={name} hintReady={loaded && !panel}
            onVoice={voice.supported ? startVoice : undefined} onVoiceTap={tapVoice} onVoiceRelease={releaseVoice}
            voiceDisabled={!loaded} voiceOn={voice.on || pill.mounted} />

      {panel && loaded && (
        <Modal key={panel === 'cari' || panel === 'scan' ? panel : 'panel'}
               closing={closing} full={panel === 'transaksi' || panel === 'edit' || KELOLA_FULL.has(panel)}
               label={PANEL_LABEL[panel] || 'Panel'} onClose={panel === 'edit' ? goBack : panel === 'transaksi' ? leaveTransfer : close}
               origin={fromBubble ? profileOrigin : null}
               originEl={fromBubble ? profileOriginEl : null}>
          {/* Semua panel berbagi satu scroller: panel baru mulai dari gulir 0 (Pengaturan: posisi tersimpan). */}
          <ScrollSeed key={panel} y={panel === 'menu' ? menuY.current : 0} />
          <KelolaFrame on={KELOLA_FULL.has(panel) && panel !== 'menu'}>
                            {panel === 'cari' && (
            <SearchPanel txs={sortedTxs} trades={view.trades} investments={view.investments}
                         accName={accName} catName={catName} catIcon={catIcon} invName={invName} userId={userId}
                         initialQuery={searchQuery} onQueryChange={setSearchQuery}
                         initialFilter={searchFilter} onFilterChange={setSearchFilter}
                         onOpen={openFromSearch} onClose={close} />
          )}
                            {panel === 'edit' && editTx && (
            <AddTransaction userId={userId} accounts={accounts} categories={base.categories}
                            budgets={budgetMap} txs={sortedTxs} tx={editTx} reload={load} onSaved={saved} onClose={goBack}
                            onDelete={() => remove(editTx)} />
          )}
                    {panel === 'kekayaan' && (
            <WealthSources total={wealthTotal} saldo={total} accounts={accounts} holdings={holdings}
                           investTotal={investTotal} groupNow={groupNow} groupCount={groupParts.length}
                           net={wealthNet.net} receivable={wealthNet.receivable} payable={wealthNet.payable}
                           onClose={close} />
          )}
                             {panel === 'wallets' && <WalletDetail total={total} accounts={accounts} onClose={close} />}
          {panel === 'menu' && (
            <Settings user={session.user} name={name} avatar={avatar} online={online}
                      payday={base.profile?.payday_day ?? null}
                      summary={profileSummary} closing={closing} initialScroll={menuY.current}
                      initialPage={settingsPage || 'main'}
                      onChanged={load}
                      onDataChanged={async () => { clearQueue(userId); await load() }}
                      onSignOut={signOut} onClose={close} onExport={exportAll}
                      /* Baris Kelola membuka panel lain; kembali dari sana mendarat di Pengaturan (`fromMenu`). */
                      onOpen={(key, y = 0) => needOnline(() => {
                        fromMenu.current = true
                        menuY.current = y
                        navTransition('push', () => (key === 'impor' ? openImport() : setPanel(key)))
                      })()} />
          )}
          {panel === 'wallet' && (
            <AddWallet accounts={everyWallet} defaultName={walletPrefill?.name || ''} defaultKind={walletPrefill?.kind || 'bank'}
                       onSaved={saved} onClose={close} />
          )}
          {panel === 'kategori' && (
            <AddCategory categories={base.categories}
                         defaultName={categoryPrefill?.name || ''}
                         defaultKind={categoryPrefill?.kind || 'pengeluaran'}
                         onSaved={saved} onClose={close} />
          )}
          {panel === 'scan' && (
            <ScanReceipt onClose={close} categories={base.categories} accounts={accounts}
              askAi={(body) => supabase.functions.invoke('baca-struk', { body }).then(({ data, error }) => {
                if (error) throw error
                return data
              })}
              onDone={(r) => {
                const text = `${r.merchant || ''} ${r.text || ''}`
                const income = /(gaji|salary|take\s*home|penghasilan|tunjangan|upah)/i.test(text)
                /* Hasil Avara AI (jenis, kategori, catatan rincian, wallet tunai) dipakai bila ada dan lolos
                   validasi; selain itu tebakan lokal seperti sebelumnya. */
                const kind = r.kind || (income ? 'pemasukan' : 'pengeluaran')
                const guess = base.categories.find((c) => c.kind === kind && c.name
                  && text.toLowerCase().includes(c.name.toLowerCase()))
                setScanPrefill({
                  kind,
                  amount: r.amount || '',
                  date: r.date || '',
                  note: r.note || r.merchant || '',
                  categoryId: r.categoryId || guess?.id || '',
                  ...(r.accountId ? { accountId: r.accountId } : {}),
                  hint: r.ai?.status === 'ok'
                    ? 'Diisi dari scan struk dan dirapikan Avara AI. Periksa dulu sebelum menyimpan.'
                    : 'Diisi dari scan struk. Periksa dulu sebelum menyimpan.',
                })
                /* Scan bukan lingkaran: jangan warisi origin panel Catat yang
                   mungkin masih tersisa dari pembukaan sebelumnya. */
                setPanel('transaksi')
              }} />
          )}
          {panel === 'catat-cepat' && (
            <QuickCapture userId={userId} accounts={accounts} categories={base.categories} rules={rules}
                          lastAccountId={sortedTxs[0]?.account_id}
                          onSaved={() => { close(); load() }}
                          onFull={() => { setScanPrefill(null); setPanel('transaksi') }}
                          onClose={close} />
          )}
          {panel === 'transaksi' && (
            <AddTransaction userId={userId} accounts={accounts} categories={base.categories}
                            budgets={budgetMap} txs={sortedTxs} prefill={scanPrefill} reload={load} onSaved={saved} onClose={leaveTransfer}
                            onLearn={(learn, payload) => {
                              saveLesson(userId, learn.key, payload)
                              saveWords(userId, learn.terms, payload)
                              /* Suara anonim ke kosakata bersama: hanya kata + jenis + kategori umum. */
                              const vote = votePayload(learn, payload, base.categories, { share: shareOn() })
                              if (vote && navigator.onLine) supabase.rpc('kamus_suara_pilih', vote).then(() => {}, () => {})
                            }} />
          )}
          {panel === 'batch' && batch && (
            <BatchReview userId={userId} items={batch.items} heard={batch.heard}
                         accounts={accounts} categories={base.categories}
                         rules={rules} lastAccountId={sortedTxs[0]?.account_id}
                         onSaved={saved} onClose={close} />
          )}
          {panel === 'impor' && (
            <ImportTransactions accounts={accounts} categories={base.categories} txs={sortedTxs}
                                trades={base.trades} openings={base.openings} online={online}
                                initialFile={importFile} onDone={load} onClose={goBack} />
          )}
          {panel === 'saldo' && saldoWallet && (
            <WalletBalance account={everyWallet.find((w) => w.id === saldoWallet.id) ?? saldoWallet}
                           txs={sortedTxs} trades={base.trades} online={online}
                           onSaved={() => { close(); load() }} onClose={close} />
          )}
          {panel === 'kelola' && (
            <Manage accounts={accounts} archived={archived} categories={base.categories}
                    initialTab={kelolaTab.current} reload={load} onClose={goBack}
                    txs={sortedTxs} trades={base.trades} online={online} />
          )}
          {panel === 'hutang-piutang' && (
            <DebtReceivable accounts={everyWallet} debts={view.debts || []} userId={userId} focusDebt={focusDebt}
                            voice={debtVoice} reload={load}
                            onClose={() => { setFocusDebt(null); setDebtVoice(null); goBack() }} />
          )}
          {panel === 'anggaran' && (
            <BudgetForm userId={userId} categories={base.categories} budgets={base.budgets} spent={spent}
                        voicePrefill={budgetPrefill}
                        onChanged={load} onOpenCategories={openCategories} onClose={goBack} />
          )}
          {panel === 'saran' && (
            <Insights insights={insights} safe={safe} cycle={cycle} onAction={runInsight} onDismiss={dismissInsight} onClose={goBack} />
          )}
          {panel === 'arus-kas' && (
            <CashflowPanel forecast={cashflow} onClose={close} />
          )}
          {panel === 'tujuan' && (
            <SavingsGoals userId={userId} goals={base.goals} wallets={accounts} balances={balances}
                          onChanged={load} onClose={goBack} onTransfer={openGoalTransfer} />
          )}
          {panel === 'bersama' && (
            <div>
              <KelolaHead title={bersamaDetail ? bersamaDetail.name : 'Tabungan bersama'}
                          onBack={bersamaDetail ? bersamaDetail.back : goBack} />
              {online ? <Bersama userId={userId} wallets={accounts} onDetail={setBersamaDetail} /> : <OfflineNote />}
            </div>
          )}
          {panel === 'berulang' && (
            <RecurringList items={base.recurring} accounts={accounts} allWallets={everyWallet}
                           categories={base.categories} reload={load} onClose={goBack} />
          )}
          {panel === 'konfirmasi' && confirmItem && (
            <ConfirmRecurring item={confirmItem}
                              wallet={everyWallet.find((w) => w.id === confirmItem.account_id)}
                              title={confirmTitle} onSaved={saved}
                              onClose={() => { close(); setConfirmItem(null) }} />
          )}
          </KelolaFrame>
        </Modal>
      )}

      {pillScrim.mounted && !isDesktop && (
        <button type="button" aria-label="Tutup asisten AI" tabIndex={-1} onClick={() => { if (voice.on && canDismiss()) voice.cancel() }}
                className={'scrim touch-none fixed inset-0 z-[47] cursor-default bg-black/35 '
                  + (pillScrim.closing ? 'anim-fade-out pointer-events-none' : 'anim-fade pointer-events-auto')} />
      )}
      {pill.mounted && !isDesktop && (
        <VoicePill voice={voice} closing={pill.closing} origin={pillOrigin.current} onFinish={finishVoice} />
      )}
      {voiceAnswer && <VoiceAnswerCard answer={voiceAnswer} onPick={pickVoice} onAction={actVoice} onOpenTx={onEdit} onAsk={onVoice}
                                       hidden={voice.on || pill.mounted}
                                       onMic={canVoice ? followVoice : undefined}
                                       canAgain={canVoice}
                                       accName={accName} catName={catName} catIcon={catIcon} invName={invName}
                                       onClose={() => { niatSeq.current += 1; setVoiceAnswer(null) }} />}
    </div>
  )
}
