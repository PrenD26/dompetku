import { useEffect, useRef, useState } from 'react'
import { tahunTarget } from '../lib/finance/kesehatan'
import GuideHost from '../components/guide/GuideHost'
import { maskedRupiah, rupiah, useMasked } from '../lib/util/format'
import { backupNow, autoEnabled, isDue, silentAllowed, markSilentFail, canRemind } from '../lib/data/backup'
import { syncQueue, retryItem, removeItem, readProfile } from '../lib/data/offline'
import { card } from '../lib/view/ui'
import DataStatus from '../components/layout/DataStatus'
import Icon from '../components/ui/Icon'
import OneHeader, { useIsDesktop } from '../components/layout/OneHeader'
import { HeaderTitleContext } from '../components/layout/KelolaHead'
import Dock from '../components/layout/Dock'
import Rail from '../components/layout/Rail'
import { railActive } from '../components/layout/items'
import DesktopHeader from '../components/layout/DesktopHeader'
import DesktopFabs from '../components/layout/DesktopFabs'
import ProfileButton from '../components/layout/ProfileButton'
import Investasi from './Investasi'
import Rencana from './Rencana'
import Kekayaan from './Kekayaan'
import Riwayat from './Riwayat'
import { toast, useToastFrom } from '../lib/view/toast'
import { useCekAlarm } from '../lib/pasar/useCekAlarm'
import { useIngatIngin } from '../lib/data/useIngatIngin'
import { groupByDay } from '../lib/util/dates'
import { cashAccounts } from '../lib/finance/paylater'
import { isAllocGoal } from '../lib/finance/goals'
import { afterBack, pushLayer, strayViews, useLayerBack, useViewLayer, openLayers, LAYER_KEYS } from '../lib/view/history'
import { useHeldPanel } from '../lib/view/panel'
import { gerakMs, reduced } from '../lib/view/gerak'
import { ENTER_TOTAL_MS, useEnterRise } from '../lib/view/enterRise'
import { takeCatat, useCatatRequest } from '../lib/view/catatLink'
import { takeAi, useAiRequest } from '../lib/view/aiLink'
import { usePengingat } from './dashboard/usePengingat'
import { useCocokSaldo } from './dashboard/useCocokSaldo'
import { takeBagikan, useBagikanRequest } from '../lib/view/bagikanMasuk'
import { useBalasanNotif } from './dashboard/useBalasanNotif'
import VoicePill from '../components/ui/VoicePill'
import AvaraAiPage from '../components/ui/AvaraAiPage'
import { useAiThread } from './dashboard/useAiThread'
import NavDebug from '../components/layout/NavDebug'
import { navTransition } from '../lib/view/vt'
import { AddSheet, EditActions, EditPanel, StackPanel, StackSheet } from '../components/budget/RingkasanEditor'
import DashboardPanels from './dashboard/DashboardPanels'
import { useTxActions } from './dashboard/useTxActions'
import { useVoiceFlow } from './dashboard/useVoiceFlow'
import { useVoiceUi } from './dashboard/useVoiceUi'
import { useDashboardTabs } from './dashboard/useDashboardTabs'
import { desktopAvail } from '../lib/finance/ringkasan'
import { useRingkasanLayout } from './dashboard/useRingkasanLayout'
import { DashboardFiturIcon, DashboardSearchFold, DashboardSearchIcon } from './dashboard/DashboardSearch'
import Modal from '../components/ui/Modal'
import FiturSheet from '../components/fitur/FiturSheet'
import { alatDari } from '../components/fitur/fiturData'
import AlatSheet from '../components/fitur/AlatSheet'
import { useDashboardLoad } from './dashboard/useDashboardLoad'
import { createWidgetRenderer } from './dashboard/RingkasanWidgets'
import HomeTab from './dashboard/HomeTab'
import { pushTurn } from '../lib/chat/voiceTanya'
import { EMPTY, readHiddenInsights, readSaranAi, writeHiddenInsights } from './dashboard/data'
import { useDashboardData } from './dashboard/useDashboardData'

/* Diagnosa kedip ganti tab: buka dengan `?navdebug=1`. Lihat NavDebug.jsx. */
const NAVDEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('navdebug')
/* Gestur geser tidak boleh berangkat dari kolom isian atau dari elemen yang
   menggulir sendiri — selektornya tinggal di `lib/swipe.js` (`attachSwipe`),
   satu tempat dengan logika gesturnya. */
const TITLES = { ringkasan: 'Ringkasan', riwayat: 'Riwayat', investasi: 'Investasi', rencana: 'Rencana', kekayaan: 'Aset' }
/* Judul pita di Ringkasan. Kecil dan redup supaya tidak bersaing dengan angka,
   tapi cukup tegas untuk memecah halaman jadi tiga bagian yang terbaca. */
const greet = () => {
  const h = new Date().getHours()
  return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'
}

export default function Dashboard({ session, onReady, booted = false }) {
  const userId = session.user.id
  /* Gerak masuk sekali setelah layar pembuka hilang: komponen naik dari bawah.
     Status dilepas setelah animasi selesai supaya pindah menu berikutnya
     kembali memakai gerak tab biasa, bukan gerak masuk aplikasi. */
  const rootRef = useRef(null)
  const [enterDone, setEnterDone] = useState(false)
  const enter = booted && !enterDone && !reduced()
  useEnterRise(enter, rootRef)
  useEffect(() => {
    if (!booted || enterDone) return undefined
    const id = setTimeout(() => setEnterDone(true), reduced() ? 0 : gerakMs(ENTER_TOTAL_MS))
    return () => clearTimeout(id)
  }, [booted, enterDone])
  const [base, setBase] = useState(() => ({ ...EMPTY, profile: readProfile(userId) }))
  const [confirmItem, setConfirmItem] = useState(null)
  const [editTx, setEditTx] = useState(null)
  const [hiddenInsights, setHiddenInsights] = useState(() => readHiddenInsights(userId))
  /* Narasi saran dari AI untuk kondisi siklus ini; null = pakai kalimat template. */
  const [saranAi, setSaranAi] = useState(() => readSaranAi(userId))
  /* Kata kunci awal saat panel Cari dibuka dari sebuah saran. */
  const [searchQuery, setSearchQuery] = useState('')
  const isDesktop = useIsDesktop()
  const desktopNow = useRef(isDesktop)
  useEffect(() => { desktopNow.current = isDesktop }, [isDesktop])
  /* Nomor permintaan AI terakhir: jawaban lama yang datang terlambat tidak boleh
     menimpa ucapan yang lebih baru. Dipakai UI pil dan parser perintah. */
  const niatSeq = useRef(0)
  /* Diisi setelah `useVoiceFlow` (parser perintah) siap. */
  const onVoiceRef = useRef(null)
  const {
    voice, voiceAnswer, setVoiceAnswer,
    asking, askText, setAskText,
    holding, dictTo,
    pillOrigin, canDismiss,
    startVoice, tapVoice,
    openAsk, closeAsk, startDictation, stopDictation, stopDictationSend, cancelDictation,
    sendAsk, releaseVoice, finishVoice,
    holdUp, pillUp, pillTyping, pill, pillScrim, canVoice,
    aiPage, closeAiPage, page,
  } = useVoiceUi({ desktopNow, onVoiceRef, niatSeq })
  const blockSwipeRef = useRef(false)
  const {
    tab, mounted, tabAnim,
    navStyle, hubNav, navItems,
    rencSub, setRencSub, rencTitle, setRencTitle, kekSub, setKekSub,
    changeTab, swipeRef,
  } = useDashboardTabs({ desktopNow, blockSwipeRef })
  /* Prefill kategori dari ucapan ("buat kategori pemasukan hadiah"). */
  const [categoryPrefill, setCategoryPrefill] = useState(null) // { name, kind }
  /* Prefill wallet dari ucapan ("buat wallet BCA"). */
  const [walletPrefill, setWalletPrefill] = useState(null) // { name, kind }
  /* Beberapa transaksi dari satu ucapan, menunggu ditinjau/disimpan. */
  const [batch, setBatch] = useState(null)
  /* Filter jenis panel Cari. Disimpan di sini (bersama `searchQuery`) karena
     panel Cari di-unmount saat sebuah hasil dibuka; tanpa ini kata kunci dan
     filter hilang ketika pengguna kembali dari layar ubah transaksi. */
  const [searchFilter, setSearchFilter] = useState('semua')
  /* Permintaan Riwayat dari luar ("Lihat transaksi" di lembar opsi kategori):
     { token, categoryId, kind }. Token membuat setiap ketukan baru memicu
     ulang meski kategori yang sama ditekan dua kali. */
  const [riwayatFocus, setRiwayatFocus] = useState(null)
  const openCatTxs = (cat) => {
    setRiwayatFocus({ token: Date.now(), categoryId: cat.id, kind: cat.kind })
    close()
    changeTab('riwayat')
  }

  /* Tata letak Ringkasan (urutan, sembunyikan, ukuran, tumpukan) — lib/ringkasan.js.
     Disimpan per pengguna di perangkat ini. Mode atur ditutup saat pindah menu
     supaya tidak "tertinggal" aktif saat pengguna kembali. */
  /* Mode pilih Riwayat: header dan dock disembunyikan, bilah aksi massal menggantikannya. */
  /* Keadaan mode pilih Riwayat (null = tidak memilih), dilaporkan Riwayat lewat `onSelecting`. Di HP ia
     mengubah One Header jadi header mode pilih; di laptop hanya menyembunyikan tombol-tombol Dock. */
  const [riwayatPilih, setRiwayatPilih] = useState(null)
  const pilihAktif = !!riwayatPilih && tab === 'riwayat'
  const pil = pilihAktif ? riwayatPilih : null
   const [panelNow, setPanel] = useState(null)
  /* true selama sub-halaman dibuka dari menu Kelola: tombol kembali ke menu, bukan menutup modal. */
  const fromMenu = useRef(false)
  /* Gulir Pengaturan saat salah satu baris Kelola dibuka; dipulihkan saat kembali ke menu. 0 = buka baru. */
  const menuY = useRef(0)
  /* Sub-halaman Pengaturan yang sedang dibuka saat sebuah panel Kelola dibuka darinya (mis. 'data'); kembali dari panel itu mendarat di sana, bukan di menu utama. */
  const menuPage = useRef('main')
  /* true bila sub-halaman Kelola punya entri riwayat sendiri di atas entri menu. */
  const menuExtra = useRef(false)
  /* true selama layar ubah transaksi dibuka dari hasil pencarian: kembali
     (tombol back, gestur, tombol di layar) mundur satu langkah ke Cari, bukan
     menutup semuanya. Memakai `menuExtra` untuk entri riwayat tambahan, sama
     seperti Kelola → sub-halaman. */
  const fromSearch = useRef(false)
  /* Permintaan ke halaman Rencana (widget, suara, saran, Pengaturan, Guide): dibaca sekali oleh Rencana. */
  const [rencanaReq, setRencanaReq] = useState(null)
  const rencanaSeq = useRef(0)
  /* Tab awal panel Kelola: dibuka dari Anggaran lewat "Buka kategori" → 'kategori'.
     Dikembalikan ke 'wallet' begitu panel Kelola tidak lagi aktif. */
  const kelolaTab = useRef('wallet')
  useEffect(() => { if (panelNow !== 'kelola') kelolaTab.current = 'wallet' }, [panelNow])
  const openCategories = () => { kelolaTab.current = 'kategori'; navTransition('push', () => setPanel('kelola')) }
  const [panelOrigin, setPanelOrigin] = useState(null)
  const [panelOriginEl, setPanelOriginEl] = useState(null)
  /* Halaman awal Pengaturan saat dibuka lewat suara ("buka menu preferensi").
     Dikosongkan lagi begitu panel ditutup supaya pembukaan biasa mulai dari menu. */
  const [settingsPage, setSettingsPage] = useState(null)
  const [scanPrefill, setScanPrefill] = useState(null)
  const [importFile, setImportFile] = useState(null)
  const [shared, setShared] = useState(null)
  const [saldoWallet, setSaldoWallet] = useState(null)
  const [focusDebt, setFocusDebt] = useState(null)
  /* Aset yang dibuka dari ketukan pengingat pajak: { id, token }. */
  const [focusAsset, setFocusAsset] = useState(null)
  /* Perintah suara hutang/piutang: { action:'add', prefill } atau { action:'pay', debtId, amount, walletId }. */
  const [debtVoice, setDebtVoice] = useState(null)
  /* Konteks percakapan bertahan walau kartu ditutup oleh tahan/ketuk tombol AI. */
  const lastTurn = useRef(null)
  /* Beberapa giliran terakhir (ucapan + jawaban yang tampil) untuk Tanya AI: "itu beneran?" dan
     "yang kedua?" hanya punya arti bila AI tahu jawaban sebelumnya. */
  const turns = useRef([])
  useEffect(() => {
    if (!voiceAnswer || voiceAnswer.loading) return
    lastTurn.current = voiceAnswer.follow
      ? { q: voiceAnswer.asked || voiceAnswer.heard || voiceAnswer.title, follow: voiceAnswer.follow, at: Date.now() }
      : null
    turns.current = pushTurn(turns.current, voiceAnswer)
  }, [voiceAnswer])
  const [loaded, setLoaded] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  useCekAlarm(session.user.user_metadata?.avara_alarm, online)
  useIngatIngin(userId, session.user.user_metadata?.avara_ingin)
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
      const steps = (menuExtra.current ? -2 : -1) - strayViews()
      menuExtra.current = false
      history.go(steps)
    }
  }, [panelNow, settingsPage])
  useEffect(() => {
    if (panelNow !== 'menu' && settingsPage !== null) setSettingsPage(null)
  }, [panelNow, settingsPage])
  useLayerBack((st) => {
    if (st && st.panel) {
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
    fromSearch.current = false
    layerPushed.current = false
    setPanel(null)
    setScanPrefill(null)
  })
  // Tahan isi panel sebentar supaya bisa beranimasi saat ditutup.
  // Panel yang dibuka dari elemen tertentu (foto profil, kartu Ringkasan) menyusut dengan
  // lingkaran clip-path 440 ms → tahan 460, selama asal lingkarannya (`panelOrigin`) masih ada.
  // Panel lain (Catat, ubah transaksi, sheet) memakai `anim-swipe-out` 300 ms
  // → tahan 320. Asal animasi dibersihkan saat panel dilepas.
  const { data: panel, closing } = useHeldPanel(panelNow, () => (panelOrigin ? 460 : 320), () => {
    setPanelOrigin(null); setPanelOriginEl(null)
  })
  const netFirst = useRef(true)
  useEffect(() => {
    if (netFirst.current) { netFirst.current = false; if (online) return }
    /* Offline sekarang punya bilah status permanen (DataStatus), jadi toast
       offline tidak perlu lagi — dulu ia muncul cepat lalu hilang. Kabar
       "kembali online" tetap berguna karena sifatnya sesaat. */
    if (online) toast.success('Kembali online. Catatan yang menunggu dikirim otomatis.', { id: 'net', duration: 3500 })
  }, [online])
  const { load, syncNow } = useDashboardLoad({
    userId, syncing, setSyncing, setBase, setCachedAt, setError, setLoaded,
  })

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
    const email = session.user.email
    if (!canRemind(userId, email)) return                       // Drive belum pernah dihubungkan: jangan ganggu
    if (!silentAllowed(userId, email)) { setNeedBackup(true); return } // sudah gagal diam-diam hari ini: pengingat saja
    backupNow(session.user, { interactive: false }).catch(() => { markSilentFail(userId); setNeedBackup(true) })
  }, [loaded, online, userId, session.user])

  const backupFromReminder = async () => {
    try {
      await backupNow(session.user, { interactive: true })
      setNeedBackup(false)
      toast.success('Cadangan tersimpan di Google Drive.', { id: 'backup', duration: 3500 })
    } catch (e) {
      setError(e.message || 'Cadangan gagal')
    }
  }
  useEffect(() => {
    if (needBackup && online)
      toast('Cadangan hari ini belum dibuat.', { id: 'backup', duration: 8000, action: { label: 'Cadangkan', run: backupFromReminder } })
  }, [needBackup, online]) // eslint-disable-line react-hooks/exhaustive-deps
  /* Semua angka turunan halaman ini (wallet, siklus, kekayaan, anggaran, saran,
     arus kas, widget) dihitung di satu tempat: `useDashboardData`. */
  const {
    queue, view, accounts, archived, everyWallet, sortedTxs,
    cycle, spent, total, holdings, investTotal, groupParts, groupNow,
    wealthTotal, wealthNet, wealthSeries, wealthMonth,
    budgets, budgetMap, budgetLimit, budgetUsed, budgetPct, safe,
    due, todayKey, debtDue, debtTile,
    accName, kelompok, catName, catIcon, invName, balances, goals, rules,
    insights, status, cashflow, spendingPlan, arusDepan, cycleDays, cycleTotals, cycleNext,
    tagihan, kategoriTop, bulanIni, mingguIni, rajin, investTren,
    jatah, cepat, rasio, langganan, boros, kesehatan,
    urgentInsights, cycleInsights, hasCycle, hasSaran,
    saranNarasi, profileSummary,
  } = useDashboardData({ userId, base, loaded, masked, hiddenInsights, saranAi, setSaranAi, posLinks: session.user.user_metadata?.avara_pos })

  /* Tutup form Catat: dari hasil pencarian kembali ke pencarian; selain itu
     menutup panel seperti biasa. */
  const leaveTransfer = () => { if (fromSearch.current) goBack(); else close() }
  const close = () => { fromMenu.current = false; menuPage.current = 'main'; fromSearch.current = false; setPanel(null); setScanPrefill(null); setImportFile(null); setSaldoWallet(null); setSearchQuery(''); setCategoryPrefill(null); setWalletPrefill(null); setBatch(null); setDebtVoice(null) }
  /* Satu pintu masuk ke halaman Rencana (segmen, layar kedua, atau modalnya). Panel yang sedang
     terbuka ditutup dulu, lalu permintaan diberi nomor supaya Rencana membacanya sekali. */
  const openRencana = (req = {}) => {
    if (!loaded) return
    if (panelNow) close()
    /* Alat (Cek kesehatan, Rekap siklus, dst.) tidak pindah tab: lembarnya dibuka di sini. */
    const alat = alatDari(req)
    if (alat) { openAlat({ type: alat }); return }
    /* Di laptop Tabungan bersama punya halaman sendiri. */
    setRencanaReq({ ...req, sub: req.shared && isDesktop ? 'bersama' : req.sub, n: ++rencanaSeq.current })
    changeTab('rencana')
  }
  /* Sidebar laptop. Pindah tab cukup `changeTab`; di tab yang sama, layar kedua atau lembar yang terbuka
     ditutup dulu lewat riwayat, baru segmennya diganti. */
  const goRail = (item) => {
    if (item.action === 'fitur') { openFitur(); return }
    const apply = () => {
      if (item.tab === 'rencana') setRencSub(item.sub)
      else if (item.tab === 'kekayaan') setKekSub(item.sub)
    }
    const layers = item.tab === tab && (tab === 'rencana' || tab === 'kekayaan') ? openLayers() : 0
    if (layers) {
      history.go(-layers)
      afterBack(apply)
      return
    }
    apply()
    changeTab(item.tab)
  }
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
  /* Tombol kamera di kolom cari (di atas kartu): buka pemindai struk, yang langsung menyalakan kamera. */
  const openScanCamera = () => {
    if (voice.on) voice.cancel()
    setScanPrefill(null)
    setPanel('scan')
  }
   const saved = (flag) => {
    fromMenu.current = false
    fromSearch.current = false
    setPanel(null); setConfirmItem(null); setScanPrefill(null); setCategoryPrefill(null); setBatch(null); load()
    toast.success(flag === 'queued' ? 'Disimpan di HP, dikirim saat internet kembali.' : flag === 'edited' ? 'Perubahan disimpan' : flag === 'wallet' ? 'Wallet ditambahkan' : flag === 'kategori' ? 'Kategori ditambahkan' : 'Tersimpan', { id: 'saved', duration: 2500 })
  }

  // Fitur yang butuh server
  const needOnline = (fn) => () => {
    if (!navigator.onLine) return setError('Fitur ini butuh internet.')
    setError('')
    fn()
  }

  /* Hapus/urungkan, aksi massal, duplikat, ubah, lewati jadwal, dan keluar:
     `useTxActions` (pages/dashboard/useTxActions.js). */
  const { remove, bulkDelete, bulkCategory, duplicateTx, duplicateFromSearch, onEdit, skipDue, signOut } = useTxActions({
    userId, session, everyWallet, archived, queue, load, close,
    setError, setEditTx, setPanel, setScanPrefill, fromSearch, txs: view.txs,
  })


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

  /* Ubin pengaturan cepat / pintasan ikon (APK): buka form Catat setelah data siap. Form yang sudah terbuka dibiarkan. */
  const catatReq = useCatatRequest()
  useEffect(() => {
    if (!catatReq || !loaded) return
    takeCatat()
    if (panelNow === 'transaksi') return
    setScanPrefill({ kind: catatReq.kind, quiet: true })
    setPanel('transaksi')
  }, [catatReq, loaded]) // eslint-disable-line react-hooks/exhaustive-deps

  /* Widget Catat cepat: form Catat terisi nominal, catatan, kategori, dan wallet kebiasaan. Tidak pernah
     langsung menyimpan: pengguna memeriksa lalu menyimpan sendiri. Kategori/wallet yang sudah dihapus dilewati. */
  const openCocokSaldo = () => { if (panelNow) close(); setPanel('cocok-saldo') }
  usePengingat({
    userId, loaded, recurring: base.recurring, debts: view.debts, investments: view.investments,
    accounts, txs: view.txs, catName, todayKey, masked,
    open: (req) => {
      if (req.type === 'berulang') {
        const item = base.recurring.find((r) => String(r.id) === String(req.ref))
        if (item) runInsight({ action: { kind: 'due', item } })
      } else if (req.type === 'hutang') {
        const debt = view.debts?.find((x) => String(x.id) === String(req.ref))
        if (debt) { setFocusDebt(debt); setPanel('hutang') }
      } else if (req.type === 'pajak') {
        if (panelNow) close()
        setFocusAsset({ id: String(req.ref), token: Date.now() })
        changeTab('investasi')
      } else if (req.type === 'saldo') openCocokSaldo()
      else changeTab('kekayaan')
    },
  })
  /* Seminggu sekali Dashboard menanyakan kesediaan mencocokkan saldo tiap wallet. */
  useCocokSaldo({ userId, loaded, accounts, todayKey, open: openCocokSaldo })

  /* Semua fitur: lembar yang dibuka dari tombol kotak-kotak di kolom Cari, kartu Pintasan di Ringkasan, atau
     sidebar laptop. `runFitur` menjalankan satu fitur: Kategori dan Cocokkan saldo membuka panelnya, sisanya
     menjadi permintaan ke Rencana (layar kedua atau lembar). Dari lembar, lembarnya ditutup dulu lewat
     riwayat, baru fiturnya dibuka (menghindari dua lapisan riwayat bertabrakan). */
  const [fiturOpen, setFiturOpen] = useState(false)
  const fiturHeld = useHeldPanel(fiturOpen || null)
  const closeFitur = () => setFiturOpen(false)
  useViewLayer(fiturOpen, closeFitur, 'sheet')
  const openFitur = () => { if (loaded) setFiturOpen(true) }
  /* Lembar alat. `alatBase` = isi riwayat sebelum lembar dibuka, untuk menghitung lapisan di dalamnya. */
  const [alat, setAlat] = useState(null)
  const alatHeld = useHeldPanel(alat)
  const alatBase = useRef({})
  useViewLayer(!!alat, () => setAlat(null), 'alat')
  const openAlat = (next) => {
    alatBase.current = history.state ?? {}
    setAlat(next)
  }
  /* Lembar bisa ditutup (geser, ketuk latar) selagi detail di dalamnya terbuka: buang semua lapisannya
     sekaligus, kalau tidak entri sisanya membuat tombol back berikutnya seolah tidak bekerja. */
  const closeAlat = () => {
    const st = history.state ?? {}
    const n = LAYER_KEYS.filter((k) => st[k] && st[k] !== alatBase.current[k]).length
    if (st.alat && n > 1) history.go(-n)
    else setAlat(null)
  }
  const runFitur = (key) => {
    if (!loaded) return
    if (key === 'kategori') openCategories()
    else if (key === 'cocok') openCocokSaldo()
    else openAlat({ type: key })
  }
  const pickFitur = (key) => {
    afterBack(() => runFitur(key))
    closeFitur()
  }

  const openQuickEntry = (q) => {
    if (!loaded) return
    setScanPrefill({
      kind: 'pengeluaran',
      amount: q.amount,
      note: q.note,
      ...(base.categories.some((c) => !c.archived_at && !c.sistem && c.id === q.categoryId) ? { categoryId: q.categoryId } : {}),
      ...(accounts.some((a) => a.id === q.accountId) ? { accountId: q.accountId } : {}),
      quiet: true,
    })
    setPanel('transaksi')
  }

  /* Catat/Transfer dari rincian kartu wallet di Kekayaan: form Catat dengan jenis dan wallet sudah dipilih. */
  const openCatat = (kind, wallet) => {
    if (!loaded) return
    setScanPrefill({ kind, accountId: wallet.id, quiet: true })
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
    if (m.tab === 'rencana') { openRencana({ sub: m.rencSub, view: m.view, modal: m.modal, shared: m.shared }); return }
    if (m.tab) { changeTab(m.tab); return }
    if (m.panel === 'menu') {
      menuY.current = 0
      menuPage.current = 'main'
      setPanelOrigin(null)
      setPanelOriginEl(null)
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

  /* Perintah suara (paham ucapan, buka panel/form, jawab pertanyaan): `useVoiceFlow`. */
  const { onVoice, pickVoice, actVoice } = useVoiceFlow({
    userId, accounts, base, view, goals, balances, sortedTxs, rules, catName, accName,
    voiceAnswer, setVoiceAnswer, setCategoryPrefill, setWalletPrefill, openRencana,
    setDebtVoice, setError, setScanPrefill, setSearchQuery, setPanel,
    niatSeq, lastTurn, turns, openVoiceMenu, onEdit, remove, bulkCategory, startVoice, tapVoice,
    setBatch, setFocusDebt,
    simulasiCtx: { total, safe, cashflow, fmt: masked ? maskedRupiah : rupiah },
  })
  /* Riwayat percakapan halaman Avara AI. Ucapan dan ketikan lewat `thread.ask`, pembungkus `onVoice`. */
  const thread = useAiThread({ voiceAnswer, onVoice })
  onVoiceRef.current = thread.ask
  /* Percakapan yang sudah lama didiamkan dimulai ulang saat halaman dibuka lagi. */
  const openAi = (originEl) => { if (!aiPage && thread.stale()) thread.newChat(); openAsk(originEl) }
  /* Ubin "Tanya Avara AI", pintasan ikon, dan tombol mik di notifikasi Catat cepat (APK): buka halaman AI setelah data
     siap; `mic` langsung mulai mendikte (setelah halaman selesai terbuka). Dikte tetap hanya mengisi kolom,
     mengirimnya perlu mengetuk batang berhenti. Bila PIN aktif, halaman terbuka di bawah layar kunci. */
  const aiReq = useAiRequest()
  useEffect(() => {
    if (!aiReq || !loaded) return
    takeAi()
    if (!aiPage) openAi()
    /* Tanpa pembersihan timer: `takeAi` mengosongkan permintaan sehingga efek ini langsung berjalan ulang, dan
       pembersihan akan membatalkan dikte sebelum sempat mulai. */
    if (aiReq.mic && voice.supported) setTimeout(() => startDictation('lanjut'), gerakMs(380))
  }, [aiReq, loaded]) // eslint-disable-line react-hooks/exhaustive-deps
  const newAiChat = () => {
    thread.newChat(); setVoiceAnswer(null); setAskText('')
    lastTurn.current = null; turns.current = []
  }

  /* Panel impor dibuka dari menu Kelola, atau langsung dengan sebuah berkas
     kalau pengguna memilih file dari luar (mis. hasil unduhan bank). */
  const openImport = (file = null) => {
    if (!loaded) return
    setImportFile(file)
    setPanel('impor')
  }

  /* Berkas dari menu Bagikan (APK): buka impor statement setelah data siap. Impor yang sudah terbuka dipakai;
     panel itu sendiri yang memutuskan berkas dibaca, ditambahkan, atau ditolak sementara. */
  const bagikanReq = useBagikanRequest()
  useEffect(() => {
    if (!bagikanReq || !loaded) return
    takeBagikan()
    setShared(bagikanReq)
    if (panelNow === 'impor') return
    setImportFile(null)
    setPanel('impor')
  }, [bagikanReq, loaded]) // eslint-disable-line react-hooks/exhaustive-deps

  /* "Sisihkan" membuka halaman Rencana → Tabungan langsung di form Tambah dana
     (lihat `SavingsGoals`). Alokasi bukan transaksi, jadi tidak lewat form Catat.
     Tujuan lama yang belum diubah ke alokasi hanya membuka daftar, tempat tombol
     "Ubah ke alokasi" berada. */
  const openGoalAlloc = (goal) => {
    if (!goal) return
    if (isAllocGoal(goal)) openRencana({ sub: 'tabungan', goalId: goal.id })
    else openRencana({ sub: 'tabungan', view: 'tujuan' })
  }

  /* Aksi saran memakai jalur yang sudah ada: halaman Rencana, alur konfirmasi
     tagihan yang sama, dan prefill transfer tujuan yang sama. Tidak ada layar
     baru yang harus dijaga sendiri. */
  const runInsight = (item) => {
    const action = item?.action
    if (!action) return
    if (action.kind === 'panel') {
      if (action.panel === 'anggaran') return openRencana({ sub: 'anggaran' })
      if (action.panel === 'berulang') return openRencana({ sub: 'rutin', modal: 'recur' })
      if (action.panel === 'tujuan' || action.panel === 'bersama') return openRencana({ sub: 'tabungan', shared: action.panel === 'bersama' })
      if (action.panel === 'arus-kas') return openRencana({ view: 'arus-kas' })
      if (action.panel === 'saran') return openRencana({ modal: 'saran' })
      return setPanel(action.panel)
    }
    if (action.kind === 'jadwal') {
      return openRencana({ sub: 'anggaran', modal: 'recur', start: 'add', draft: action.draft ?? null })
    }
    if (action.kind === 'search') {
      setSearchQuery(action.query || '')
      return setPanel('cari')
    }
    if (action.kind === 'allocate') {
      return openGoalAlloc(action.goal)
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

  /* Asal animasi lingkaran: ukur elemen yang diketuk (foto profil, kartu Ringkasan) sekali
     saat panel dibuka. Pengukuran gagal → origin null → panel naik dari bawah, jadi panel
     tetap selalu muncul. Elemennya disimpan untuk animasi menutup, karena posisinya bisa
     bergeser sejak dibuka (halaman menggulir). Total Kekayaan sengaja tanpa lingkaran:
     rinciannya panjang dan masuk dengan geser naik seperti panel Catat. */
  const openPanelFrom = (el, key) => {
    const r = el?.getBoundingClientRect?.()
    const ok = key !== 'kekayaan' && r && r.width > 0
    setPanelOrigin(ok
      ? { x: r.left + r.width / 2, y: r.top + r.height / 2, r: Math.min(r.width, r.height) / 2 }
      : null)
    setPanelOriginEl(ok ? el : null)
    setPanel(key)
  }

  const openSettings = (el) => {
    if (!loaded) return
    menuY.current = 0
    menuPage.current = 'main'
    setSettingsPage(null)
    openPanelFrom(el, 'menu')
  }

  /* Menu Rencana dan Kekayaan (HP): satu ketukan ke halaman yang di laptop ada di
     Pengaturan → Kelola keuangan. Aturan online dan animasi lingkaran sama dengan baris Kelola. */
  const openFromHub = (key, el) => {
    if (!loaded) return
    needOnline(() => openPanelFrom(el, key))()
  }

  /* Panduan praktik (Guide) membuka form yang sama dengan jalur biasa, tanpa isian awal. Aturan
     online mengikuti pintu masuk aslinya (Rencana/Kekayaan lewat `needOnline`/`openFromHub`). */
  const guideOpen = (key) => {
    if (!loaded) return
    if (key === 'transaksi') openAdd()
    else if (key === 'wallet') { setWalletPrefill(null); setPanel('wallet') }
    else if (key === 'kategori') { setCategoryPrefill(null); setPanel('kategori') }
    else if (key === 'anggaran' || key === 'tujuan') {
      needOnline(() => openRencana(key === 'tujuan' ? { sub: 'tabungan', view: 'tujuan' } : { sub: 'anggaran' }))()
    }
    else openFromHub(key, null)
  }
  /* Tur selesai atau dilewati: tutup lembar yang dibuka tur (Tambah wallet, Tambah anggaran, Buat tujuan,
     Tambah hutang) lebih dulu lewat riwayat, baru panelnya bila ada, supaya tidak ada entri riwayat
     tersisa. `base` = lapisan yang sudah terbuka sebelum tur mulai, tidak ikut ditutup. Tanpa menyimpan. */
  const guideClose = (base = 0) => {
    const st = typeof history.state === 'object' ? history.state : null
    const all = st ? ['sub', 'view', 'sheet', 'grup'].filter((k) => st[k]).length : 0
    const inner = Math.max(0, all - base)
    if (panelNow) { if (inner) { afterBack(close); history.go(-inner) } else close() }
    else if (inner) history.go(-inner)
  }
  /* Tur dari Pengaturan → Guide selesai: buka Pengaturan langsung di halaman Guide (jalur yang sama
     dengan perintah suara "buka menu"). */
  /* Catatan dari notifikasi "Catat cepat" yang menunggu dicek (APK): beri tahu dan arahkan ke halamannya. */
  useBalasanNotif({
    aktif: loaded,
    lihat: () => openVoiceMenu({ panel: 'menu', page: 'notif' }),
    ctx: { accounts, categories: base.categories, rules, lastAccountId: sortedTxs[0]?.account_id, userId },
  })

  const guideBack = () => openVoiceMenu({ panel: 'menu', page: 'guide' })

  /* Lingkaran dari elemen asal berlaku untuk seluruh tumpukan panel yang dibuka dari situ
     (Pengaturan dan halaman di dalamnya, rincian kekayaan). Cari dan Scan punya Modal sendiri
     (kunci berbeda) dan tidak memakai asal ini. */
  const fromOrigin = panel !== 'cari' && panel !== 'scan'

  const OfflineNote = () => (
    <div className={card + ' mt-4'}>
      <p className="text-sm text-muted">Bagian ini butuh internet. Sambungkan lagi untuk melihatnya.</p>
    </div>
  )


  /* ===== Kartu Ringkasan yang bisa diatur =====
     `renderWidget` menggambar satu kartu; urutan, ukuran, dan tumpukannya
     diputuskan `plan()` di lib/ringkasan.js. Kartu tanpa data (mis. Hutang saat
     belum ada hutang) tidak masuk `avail`, jadi tidak muncul dan tidak ikut
     mode atur. */
  const hasDebtCard = debtTile.piutangPct !== null
  const avail = new Set([
    'kekayaan', 'terbaru',
    ...(loaded ? ['aman', 'prediksi'] : []),
    ...(hasCycle ? ['siklus'] : []),
    ...(hasSaran ? ['saran'] : []),
    ...(budgetLimit > 0 ? ['anggaran'] : []),
    ...(hasDebtCard ? ['hutang'] : []),
    ...(base.goals.length > 0 ? ['tujuan'] : []),
    ...(groupParts.length > 0 ? ['bersama'] : []),
    ...(tagihan.count > 0 ? ['tagihan'] : []),
    ...(kategoriTop.top.length > 0 ? ['kategori'] : []),
    ...(bulanIni.now > 0 ? ['bulanan'] : []),
    ...(view.txs.length > 0 ? ['minggu', 'catat'] : []),
    ...(investTotal > 0 ? ['portofolio'] : []),
    ...(jatah ? ['jatah'] : []),
    ...(cepat.length > 0 ? ['cepat'] : []),
    ...(rasio.pct != null ? ['rasio'] : []),
    ...(kesehatan.jumlah > 0 ? ['kesehatan'] : []),
    ...(langganan.count > 0 ? ['langganan'] : []),
    ...(boros ? ['boros'] : []),
  ])
  const {
    layout, editing, setEditing, changeLayout, layoutAwal,
    setSelId, adding, setAdding, stackSheet, setStackSheet,
    lay, rows, movable, shownIds, pairs, selected, selectedItem,
    hideWidget, stackSelected, leaveSelected, splitSelected, candidates,
    sizeOf, isDefault, defaultLayout, moveWidget, moveTo, setSize, setTujuan, toggleHidden,
  } = useRingkasanLayout({ userId, tab, avail: isDesktop ? desktopAvail(avail) : avail })
  /* Harus sesudah useRingkasanLayout: `layout` dan `sizeOf` berasal dari sana (dipakai sebelum dideklarasikan
     = layar putih "Cannot access before initialization"). */
  const recent = groupByDay(sortedTxs.slice(0, Number(sizeOf(layout, 'terbaru')) || 5))

  /* Kartu Ringkasan yang bisa diatur: `createWidgetRenderer` (pages/dashboard/RingkasanWidgets.jsx). */
  const { renderItem, renderWidget } = createWidgetRenderer({
    isDesktop,
    setPanel, base, cashflow, cycleDays, cycleTotals, cycleNext, cycleInsights, status,
    runInsight, budgetPct, budgetLimit, budgetUsed, needOnline,
    wealthSeries, wealthTotal, wealthMonth, total, investTotal, groupNow, openPanelFrom,
    debtTile, goals, balances, layout, openGoalAlloc, groupParts, name, tagihan, openRencana,
    kategoriTop, changeTab, bulanIni, mingguIni, investTren, jatah, cepat, openQuickEntry,
    rasio, langganan, boros, kesehatan, rajin, openAdd, recent, accounts, spendingPlan,
    accName, kelompok, catName, catIcon, onEdit,
  })


  /* Header HP memakai judul layar kedua saat submenu Rencana terbuka. `viewKey`
     ikut berubah supaya tiap lapisan punya posisi gulir sendiri yang diingat (kembali dari submenu
     mendarat di tempat semula), sama seperti pindah menu. */
  blockSwipeRef.current = !!panelNow || editing
  const railItem = railActive(tab, rencSub, kekSub)
  const headerTitle = tab === 'rencana' && rencTitle ? rencTitle : ((isDesktop ? railItem?.label : TITLES[tab]) ?? '')

  /* Data dan fungsi yang dipakai halaman Rencana dan lembar alat. */
  const rencanaData = { userId, posLinks: session.user.user_metadata?.avara_pos, ingin: session.user.user_metadata?.avara_ingin, zakat: session.user.user_metadata?.avara_zakat, holdings, debts: view.debts || [], masukSiklus: cycleTotals?.masuk ?? 0, base, budgets, accounts, everyWallet, balances, goals, spent, online, load, insights, status, saranNarasi, safe, cycle, cashflow, spendingPlan, arusDepan, runInsight, dismissInsight, openCategories, OfflineNote, total, txs: view.txs,
    today: todayKey, tahun: tahunTarget(todayKey), kesehatan, bersih: wealthNet.net, targets: session.user.user_metadata?.avara_target,
    catatBeli: (b) => { setScanPrefill({ kind: 'pengeluaran', amount: b.amount, note: b.name }); setPanel('transaksi') } }

  return (
    <div ref={rootRef}>
      <Rail active={railItem?.key} onGo={goRail} name={name} avatar={avatar} onSettings={openSettings} enter={enter} />

      <div className={'mx-auto w-full max-w-[1100px] px-3 pb-[calc(9rem+env(safe-area-inset-bottom))] pt-0 lg:mx-0 lg:ml-[248px] lg:w-auto lg:px-6 lg:pb-28 lg:pt-5 xl:ml-[272px] xl:px-8 ' + 'lg:max-w-none' + (tab === 'ringkasan' ? ' xl:!pb-0' : '')}>
        {/* HP: header menempel di atas saat gulir (latar --base opak, z-30 di bawah dock z-40 dan
            Modal z-50). Laptop tetap statis. Foto profil: di HP ia di kanan baris aksi (`ProfileButton`, buka
            Pengaturan) untuk kedua gaya bilah; di laptop ia tombol Pengaturan di Rail. Kolom Cari (`fold`) ikut terlipat saat header
            kecil dan digantikan ikon cari di kanan baris aksi (slot `right`, muncul lewat
            `data-mini` dari OneHeader). */}
        {!isDesktop ? (
        <>
          <OneHeader
            windowScroll
            enter={enter}
            ready={loaded}
            viewKey={tab === 'rencana' ? tab + ':' + (rencTitle ?? '') : tab}
            title={pil ? (pil.n > 0 ? `${pil.n} dipilih` : 'Pilih transaksi') : headerTitle}
            subtitle={pil ? (pil.total ? <span className={'font-bold ' + pil.tone}>{pil.total}</span> : null)
              : tab === 'ringkasan' ? `${greet()}, ${name}` : null}
            miniSub={pil?.total ? <span className={pil.tone}>{pil.total}</span> : null}
            left={pil ? (
              <button type="button" aria-label="Selesai memilih" data-select-toggle onClick={pil.exit}
                      className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-ink">
                <Icon name="x" size={20} />
              </button>
            ) : null}
            right={pil ? (
              <button type="button" disabled={pil.selectable === 0} onClick={pil.toggleAll}
                      className="h-11 shrink-0 cursor-pointer whitespace-nowrap rounded-full bg-[var(--chip)] px-4 text-[13.5px] font-extrabold text-brand-600 disabled:opacity-40">
                {pil.all ? 'Kosongkan' : `Pilih semua (${pil.selectable})`}
              </button>
            ) : (
              <>
                <DashboardFiturIcon loaded={loaded} onOpen={openFitur} />
                <DashboardSearchIcon loaded={loaded} onOpen={() => { if (voice.on) voice.cancel(); setPanel('cari') }} />
                {hubNav && <ProfileButton avatar={avatar} name={name} disabled={!loaded} onOpen={openSettings} />}
              </>
            )}
            fold={(
              <DashboardSearchFold
                loaded={loaded}
                hidden={!!pil}
                onOpenSearch={() => { if (voice.on) voice.cancel(); setPanel('cari') }}
                onOpenScan={openScanCamera}
                onOpenFitur={openFitur}
              />
            )}
          />
        </>
        ) : (
        // Ringkasan: judul, Cari, dan "Atur widget" menempel di atas saat konten digulir.
        <div className={tab === 'ringkasan' ? 'sticky top-0 z-30 -mt-5 bg-[var(--base)] pt-5' : undefined}>
        <div className={enter ? 'app-rise' : undefined}>
          <DesktopHeader title={headerTitle}
            side={tab !== 'ringkasan' ? null : (
              <>
                <h2 className="m-0 text-[20px] font-extrabold text-ink">Widget</h2>
                {!editing && (
                  <button type="button" disabled={!loaded} onClick={() => setEditing(true)}
                          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-[var(--surface)] px-4 text-[13.5px] font-bold text-ink disabled:opacity-60">
                    <Icon name="widget" size={16} />Atur widget
                  </button>
                )}
              </>
            )}
            search={{
              txs: sortedTxs, catName, accName, investments: view.investments, userId, disabled: !loaded,
              onCamera: openScanCamera,
              onSubmit: (q, f) => { if (voice.on) voice.cancel(); setSearchQuery(q); setSearchFilter(f); setPanel('cari') },
            }} />
        </div>
        </div>
        )}

        <div className={enter ? 'app-rise' : undefined}>
          <DataStatus online={online} count={queue.length} cachedAt={cachedAt} syncing={syncing}
                      onSync={syncNow} onReload={load} />
        </div>

<div ref={swipeRef} className={'-mx-3 overflow-x-clip px-3 lg:-mx-6 lg:px-6 xl:-mx-8 xl:px-8' + (panelNow ? '' : ' swipe-area')}>
        {/* `overflow-x: clip` (bukan `hidden`): menggeser konten 16 px tidak
            boleh memunculkan scrollbar horizontal — di desktop scrollbar klasik
            itu memicu reflow. `clip` tidak membuat scroll container, jadi
            `position: sticky` di dalam tab tetap bekerja. */}
        {mounted.includes('riwayat') && (
          <div hidden={tab !== 'riwayat'} className={tab === 'riwayat' ? (tabAnim ? tabAnim + ' ' : '') + 'rise-stagger' : undefined}>
            <Riwayat liveGroup={groupNow} onSelecting={setRiwayatPilih} onEdit={onEdit} onBulkDelete={bulkDelete} onBulkCategory={bulkCategory} onDuplicate={duplicateTx} userName={name} userEmail={session.user.email} categories={base.categories} grupGroups={base.categoryGroups ?? []} grupMap={base.categoryGroupMap ?? []} wallets={everyWallet} investments={view.investments}
                     trades={view.trades} txs={sortedTxs} openings={base.openings}
                     focusTxs={riwayatFocus}
                     budgets={budgets} spent={spent} goals={goals} goalEntries={base.goalEntries ?? []}
                     paydayDay={prof?.payday_day ?? null}
                     liveSaldo={total} liveInvest={investTotal} />
          </div>
        )}

        {mounted.includes('investasi') && (
          <div hidden={tab !== 'investasi'} className={tab === 'investasi' ? (tabAnim ? tabAnim + ' ' : '') + 'rise-stagger' : undefined}>
            <Investasi userId={userId} holdings={holdings} wallets={cashAccounts(accounts)} debts={view.debts || []}
                       focusAsset={focusAsset} snapshots={base.snapshots} targetPorsi={session.user.user_metadata?.avara_porsi} alarms={session.user.user_metadata?.avara_alarm} online={online} reload={load} />
          </div>
        )}

        {hubNav && tab === 'rencana' && (
          <div className={(tabAnim ? tabAnim + ' ' : '') + 'rise-stagger'}>
            <HeaderTitleContext.Provider value={headerTitle}>
              <Rencana sub={rencSub} onSub={setRencSub} onTitle={setRencTitle} req={rencanaReq} onReqDone={() => setRencanaReq(null)}
                       d={rencanaData} />
            </HeaderTitleContext.Provider>
          </div>
        )}

        {hubNav && mounted.includes('kekayaan') && (
          <div hidden={tab !== 'kekayaan'} className={tab === 'kekayaan' ? (tabAnim ? tabAnim + ' ' : '') + 'rise-stagger' : undefined}>
            <Kekayaan sub={kekSub} onSub={setKekSub} active={tab === 'kekayaan'} onOpen={openFromHub}
                      d={{ userId, base, accounts, archived, everyWallet, view, sortedTxs, online, load, wealthTotal, net: wealthNet.net, saldo: total, investTotal, groupNow, wealthSeries,
                           cardsCtx: { accName, kelompok, catName, catIcon, invName, onEditTx: onEdit, onCatat: openCatat },
                           onOpenTransactions: openCatTxs }} />
          </div>
        )}

        {tab === 'ringkasan' && (
          <div className={(tabAnim ? tabAnim + ' ' : '') + 'rise-stagger'}>
            <HomeTab d={{
              editing, setEditing, layout, changeLayout, isDefault, defaultLayout,
              queue, due, debtDue, urgentInsights, runInsight, accName, catName, invName,
              online, syncQueue, userId, load, retryItem, removeItem, setConfirmItem, setPanel, catIcon,
              needOnline, skipDue, setFocusDebt, lay, renderItem, renderWidget, selected, setSelId, hideWidget,
              moveWidget, moveTo, movable, rows,
              txs: view.txs, categories: base.categories, snapshots: base.snapshots, wealthTotal, groupNow, spendingPlan, masked, loaded,
              runFitur, openFitur, tahun: tahunTarget(todayKey),
            }} />
          </div>
        )}
      </div>
</div>
      {NAVDEBUG && <NavDebug />}
      {/* Mode atur: bilah aksi (atau panel widget terpilih) menggantikan dock dan tombol melayang. */}
      {editing && (
        <>
          {selected && selectedItem?.kind === 'stack' ? (
            <StackPanel ids={selectedItem.ids}
                        canUp={shownIds.indexOf(selected) > 0} canDown={shownIds.indexOf(selected) < shownIds.length - 1}
                        canAdd={candidates.length > 0}
                        onMove={(id, dir) => changeLayout((l) => moveWidget(l, id, dir, movable))}
                        onAdd={() => setStackSheet(true)} onLeave={leaveSelected} onSplit={splitSelected}
                        onClose={() => setSelId(null)} />
          ) : selected ? (
            <EditPanel id={selected} size={sizeOf(layout, selected)} pair={pairs[selected] ?? null}
                       canUp={shownIds.indexOf(selected) > 0} canDown={shownIds.indexOf(selected) < shownIds.length - 1}
                       onSize={(id, v) => changeLayout((l) => setSize(l, id, v))}
                       onMove={(id, dir) => changeLayout((l) => moveWidget(l, id, dir, movable))}
                       onHide={hideWidget} onClose={() => setSelId(null)}
                       goals={goals} tujuanId={layout.tujuanId}
                       onTujuan={(id) => changeLayout((l) => setTujuan(l, id))}
                       canStack={candidates.length > 0} onStack={() => setStackSheet(true)}
                       fixedSize={isDesktop} />
          ) : (
            <EditActions hiddenCount={lay.hidden.length} canReset={!isDefault(layout)}
                         onCancel={() => { changeLayout(() => layoutAwal.current); setEditing(false) }}
                         onReset={() => changeLayout(() => defaultLayout())}
                         onAdd={() => setAdding(true)} onDone={() => setEditing(false)} />
          )}
          {stackSheet && selected && (
            <StackSheet candidates={candidates} adding={selectedItem?.kind === 'stack'}
                        onConfirm={stackSelected} onClose={() => setStackSheet(false)} />
          )}
          {adding && (
            <AddSheet ids={lay.hidden} layout={layout} renderItem={renderItem}
                      onAdd={(id) => changeLayout((l) => toggleHidden(l, id))}
                      onSize={(id, v) => changeLayout((l) => setSize(l, id, v))}
                      fixedSize={isDesktop} onClose={() => setAdding(false)} />
          )}
        </>
      )}
      {!editing && !pilihAktif && !panel && (
        <DesktopFabs onAdd={openAdd} onAsk={openAi} disabled={!loaded} aiOn={pillUp || pill.mounted || page.mounted} enter={enter} />
      )}
      {!editing && !pilihAktif && <Dock tab={tab} onTab={changeTab} onAdd={openAdd} onQuick={openQuick}
            enter={enter}
            variant={navStyle === 'dock' ? 'dock' : 'classic'} items={navItems}
            hintReady={loaded && !panel}
            onVoice={voice.supported ? startVoice : undefined} onVoiceTap={openAi} onVoiceRelease={releaseVoice}
            voiceDisabled={!loaded} voiceOn={pillUp || pill.mounted} />}
      {/* Guide: tur dengan sorotan + sambutan untuk pengguna baru (belum punya transaksi). */}
      <GuideHost userId={userId} loaded={loaded} fresh={sortedTxs.length === 0}
                 blocked={!!panel || editing || !!pilihAktif} tab={tab} onTab={changeTab}
                 panelKey={panelNow} actions={{ open: guideOpen, close: guideClose, openGuide: guideBack }} />

      {panel && loaded && (
        <DashboardPanels {...{
          accName, kelompok, accounts, archived, avatar,
          base, batch, budgetMap, catIcon, catName, categoryPrefill, close, closing,
          confirmItem, confirmTitle, debtVoice, editTx, everyWallet,
          focusDebt, fromMenu, fromOrigin, goBack, groupNow, groupParts,
          holdings, importFile, shared, setShared, invName, investTotal, kelolaTab,
          leaveTransfer, load, menuPage, menuY, name, needOnline, online,
          openFromSearch, openImport, openRencana, onOpenTransactions: openCatTxs,
          panel, panelOrigin, panelOriginEl, profileSummary, remove, rules, saldoWallet,
          saved, scanPrefill, searchFilter, searchQuery, session,
          setConfirmItem, setDebtVoice, setFocusDebt, setPanel, setScanPrefill, setSearchFilter,
          setSearchQuery, settingsPage, signOut, sortedTxs, total,
          userId, view, walletPrefill, wealthNet, wealthTotal,
          bulkDelete, bulkCategory, duplicateFromSearch,
        }} />
      )}

      {fiturHeld.mounted && (
        <Modal closing={fiturHeld.closing} label="Semua fitur" onClose={closeFitur} smooth>
          <FiturSheet tahun={tahunTarget(todayKey)} onPick={pickFitur} onClose={closeFitur} />
        </Modal>
      )}
      {alatHeld.mounted && (
        <AlatSheet alat={alatHeld.data} closing={alatHeld.closing} d={rencanaData} onClose={closeAlat} onSwitch={setAlat}
                   onTujuan={() => { afterBack(() => openRencana({ sub: 'tabungan', view: 'tujuan' })); closeAlat() }}
                   onCatat={(b) => { afterBack(() => rencanaData.catatBeli(b)); closeAlat() }} />
      )}

      {pillScrim.mounted && (
        <button type="button" aria-label="Tutup asisten AI" tabIndex={-1} onClick={() => { if (!canDismiss()) return; if (asking) closeAsk(); else if (voice.on) voice.cancel() }}
                className={'scrim touch-none fixed inset-0 z-[47] cursor-default bg-black/25 '
                  + (pillScrim.closing ? 'anim-fade-out pointer-events-none' : 'anim-fade pointer-events-auto')} />
      )}
      {pill.mounted && (
        <VoicePill voice={voice} closing={pill.closing} origin={pillOrigin.current}
                   typing={pillTyping.current} holding={holding} onFinish={finishVoice}
                   ask={{
                     draft: askText,
                     onDraft: setAskText,
                     onSend: sendAsk,
                     onMic: voice.supported ? () => startDictation('pil') : undefined,
                     onStopMic: stopDictation,
                     dictating: dictTo === 'pil' && voice.on,
                     onExample: (txt) => { if (canDismiss()) setAskText(txt) },
                   }} />
      )}
      {page.mounted && <AvaraAiPage closing={page.closing} hidden={holdUp || pill.mounted} name={name}
                                    voice={voice} canVoice={canVoice}
                                    msgs={thread.msgs} pending={thread.pending} busy={thread.busy} answer={voiceAnswer}
                                    text={askText} onText={setAskText} onSend={sendAsk}
                                    onPick={(o) => { if (o?.label) thread.note(o.label); pickVoice(o) }}
                                    onAction={actVoice} onOpenTx={onEdit}
                                    onClose={() => { thread.dropPending(); closeAiPage() }} onNew={newAiChat}
                                    dictating={dictTo === 'lanjut' && voice.on}
                                    onMic={() => startDictation('lanjut')} onStopMic={stopDictationSend} onCancelMic={cancelDictation}
                                    canAgain={canVoice}
                                    accName={accName} catName={catName} catIcon={catIcon} invName={invName} />}
    </div>
  )
}
