import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import GuideHost from '../components/guide/GuideHost'
import { useMasked } from '../lib/util/format'
import { backupNow, autoEnabled, isDue, silentAllowed, markSilentFail, canRemind } from '../lib/data/backup'
import { syncQueue, retryItem, removeItem, readProfile } from '../lib/data/offline'
import { downloadCsv } from '../lib/impor/csv'
import { btn, btn2, card } from '../lib/view/ui'
import DataStatus from '../components/layout/DataStatus'
import Icon from '../components/ui/Icon'
import OneHeader, { useIsDesktop } from '../components/layout/OneHeader'
import { HeaderTitleContext } from '../components/layout/KelolaHead'
import Dock from '../components/layout/Dock'
import Rail from '../components/layout/Rail'
import { NAV_ITEMS, NAV_ITEMS_MOBILE } from '../components/layout/items'
import ProfileButton from '../components/layout/ProfileButton'
import Investasi from './Investasi'
import Rencana from './Rencana'
import Kekayaan from './Kekayaan'
import Riwayat from './Riwayat'
import { toast, useToastFrom } from '../lib/view/toast'
import { groupByDay } from '../lib/util/dates'
import { CSV_HEADER, csvRows } from '../lib/finance/riwayat'
import { cashAccounts } from '../lib/finance/paylater'
import { afterBack, openLayers, pushLayer, strayViews, useLayerBack, useViewLayer } from '../lib/view/history'
import { useHeldPanel } from '../lib/view/panel'
import { reduced } from '../lib/view/smooth'
import { lockScroll, unlockScroll } from '../lib/view/scrolllock'
import { useVoice } from '../lib/view/voice'
import VoicePill from '../components/ui/VoicePill'
import { dismissAllowed, joinDraft, VOICE_TAP_GUARD_MS } from '../lib/view/voicePill'
import VoiceAnswerCard from '../components/ui/VoiceAnswerCard'
import { stopSpeak } from '../lib/view/speak'
import { attachSwipe, neighbor } from '../lib/view/swipe'
import { useNavStyle } from '../lib/view/navStyle'
import NavDebug from '../components/layout/NavDebug'
import { navTransition } from '../lib/view/vt'
import { AddSheet, EditActions, EditPanel, StackPanel, StackSheet } from '../components/budget/RingkasanEditor'
import {
  defaultLayout, isDefault, leaveStack, moveTo, moveWidget, plan, readLayout,
  pairMap, setSize, setTujuan, sizeOf, stackCandidates, stackOf, stackWith, toRows, toggleHidden, unstack, writeLayout,
} from '../lib/finance/ringkasan'
import DashboardPanels from './dashboard/DashboardPanels'
import { useTxActions } from './dashboard/useTxActions'
import { useVoiceFlow } from './dashboard/useVoiceFlow'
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
const TITLES = { ringkasan: 'Ringkasan', riwayat: 'Riwayat', investasi: 'Investasi', rencana: 'Rencana', kekayaan: 'Kekayaan' }
/* Judul pita di Ringkasan. Kecil dan redup supaya tidak bersaing dengan angka,
   tapi cukup tegas untuk memecah halaman jadi tiga bagian yang terbaca. */
/* Tombol ikon polos 44 px di baris aksi OneHeader (HP). */
const ICON_BTN = 'grid h-11 w-11 cursor-pointer place-items-center rounded-full text-ink disabled:cursor-not-allowed disabled:opacity-60'
const greet = () => {
  const h = new Date().getHours()
  return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'
}

export default function Dashboard({ session, onReady }) {
  const userId = session.user.id
  const [base, setBase] = useState(() => ({ ...EMPTY, profile: readProfile(userId) }))
  const [confirmItem, setConfirmItem] = useState(null)
  /* Tawaran jadwal dari saran (gaji dari riwayat): membuka form jadwal baru yang sudah terisi. */
  const [recurDraft, setRecurDraft] = useState(null)
  const [editTx, setEditTx] = useState(null)
  const [hiddenInsights, setHiddenInsights] = useState(() => readHiddenInsights(userId))
  /* Narasi saran dari AI untuk kondisi siklus ini; null = pakai kalimat template. */
  const [saranAi, setSaranAi] = useState(() => readSaranAi(userId))
  /* Kata kunci awal saat panel Cari dibuka dari sebuah saran. */
  const [searchQuery, setSearchQuery] = useState('')
  /* Mikrofon di kolom cari (HP): satu tombol, dua fungsi (`onVoice`, di bawah). Ucapan biasa jadi
     kata kunci dan panel Cari terbuka dengan hasilnya; ucapan berawalan "tambah"/"catat" membuka
     form Catat yang sudah terisi. Scan struk tetap ada di menu tahan tombol +. `onVoice` baru
     dideklarasikan setelah data akun siap; callback ini hanya dipanggil setelah render selesai. */
  const voice = useVoice((t) => {
    /* Dikte ke kolom ketik: hasilnya masuk ke kolom (setelah teks yang sudah diketik), tidak diproses. */
    if (dictRef.current) { finishDictation(t); return }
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
  /* Pil AI punya dua mode (lihat VoicePill). TAHAN tombol AI: mikrofon menyala dan lepas memproses
     ucapan (`startVoice` + `releaseVoice`). KETUK tombol AI: pil dengan kolom ketik (`openAsk`),
     dengan mik di kolomnya untuk mendikte. `asking` = pil ketik terbuka; `askText` = isi kolom, dipakai
     bersama kolom tanya lanjutan di kartu jawaban supaya satu draf mengikuti pengguna. */
  const [asking, setAsking] = useState(false)
  const [askText, setAskText] = useState('')
  /* `holding` = jari masih menahan tombol AI (petunjuk "Lepas untuk kirim"); false pada mode dengar
     terus ("Dengarkan lagi" di kartu hasil cari), yang diselesaikan dengan mengetuk batang suara. */
  const [holding, setHolding] = useState(true)
  /* Dikte ke kolom: 'pil' (pil ketik) atau 'lanjut' (kolom di kartu jawaban); null = bukan dikte.
     `dictRef` dibaca callback useVoice di atas, `dictTo` untuk menggambar. */
  const [dictTo, setDictTo] = useState(null)
  const dictRef = useRef(null)
  /* Ukuran lingkaran tombol AI jadi asal animasi pil (VoicePill); diukur SEBELUM pil tampil karena
     tombolnya langsung disembunyikan. */
  const markOrigin = (originEl) => {
    const b = originEl?.getBoundingClientRect?.()
    pillOrigin.current = b?.width && b?.height
      ? { left: b.left, top: b.top, width: b.width, height: b.height }
      : null
  }
  /* Tombol asisten suara di Dock: menutup jawaban lama dan menghentikan bacaan sebelum mikrofon menyala.
     Sesi dimulai dalam mode tahan: hasil akhir ditahan sampai tombol dilepas (`releaseVoice`). */
  const armVoice = (originEl) => {
    markOrigin(originEl)
    pillGuard.current = Infinity
    voice.start({ auto: false, keepAlive: true })
  }
  const startVoice = (originEl) => {
    niatSeq.current += 1
    stopSpeak(); setVoiceAnswer(null); setHolding(true); armVoice(originEl)
  }
  /* Mode dengar terus: pil tetap terbuka (batang suara, geser kembali, atau area gelap yang menutup);
     ucapan diproses sendiri setelah diam sebentar. */
  const tapVoice = () => {
    pillGuard.current = performance.now() + VOICE_TAP_GUARD_MS
    setHolding(false)
    voice.setAuto(true)
  }
  /* Ketuk tombol AI: pil ketik. Jawaban lama dibuang (pertanyaan baru, bukan lanjutan). Ketukan yang
     "menyusul" setelah jari diangkat diabaikan sebentar (`pillGuard`) supaya tidak mengenai contoh
     pertanyaan atau latar gelap yang muncul tepat di bawah jari. */
  const openAsk = (originEl) => {
    niatSeq.current += 1
    stopSpeak(); setVoiceAnswer(null)
    markOrigin(originEl)
    pillGuard.current = performance.now() + VOICE_TAP_GUARD_MS
    setAskText('')
    setAsking(true)
  }
  /* Tutup pil ketik tanpa mengirim (latar gelap, swipe back): draf dibuang, dikte dihentikan. */
  const closeAsk = () => {
    voice.cancel()
    dictRef.current = null
    setDictTo(null)
    setAsking(false)
    setAskText('')
  }
  /* Dikte: kalimat yang terdengar tampil di kolom (VoicePill/AskBar membaca `voice.text`) dan menjadi
     isi kolom saat dikte selesai: ketuk batang suara, atau diam sebentar. Tidak pernah mengirim. */
  const startDictation = (to) => {
    stopSpeak()
    dictRef.current = to
    setDictTo(to)
    voice.start({ auto: true, keepAlive: true })
  }
  const finishDictation = (t) => {
    voice.cancel()
    dictRef.current = null
    setDictTo(null)
    if (t) setAskText((prev) => joinDraft(prev, t))
  }
  const stopDictation = () => finishDictation(voice.finish())
  /* Kirim isi kolom (pil ketik atau tanya lanjutan). Dikte yang masih jalan dihentikan; yang dikirim
     adalah teks yang tampil di kolom. Dari pil, pil ditutup dulu lalu `onVoice` menunggu back riwayat
     `ai` tiba (sama dengan hasil suara). Dari kartu tak ada entri riwayat, jadi langsung. */
  const sendAsk = (t) => {
    const q = String(t ?? '').trim()
    if (!q) return
    if (voice.on) voice.cancel()
    dictRef.current = null
    setDictTo(null)
    setAskText('')
    if (asking) { setAsking(false); processVoice(q) } else onVoice(q)
  }
  /* Ucapan diproses lewat jalur yang sama dengan hasil otomatis (`onVoice`), setelah entri
     riwayat pil dibuang lewat back. */
  const processVoice = (t) => {
    if (desktopNow.current) onVoice(t)
    else afterBack(() => onVoice(t))
  }
  /* Lepas tombol AI: proses ucapan yang sudah tertangkap. Lepas tanpa bicara = pil langsung
     tertutup (petunjuk "Lepas untuk kirim"), bukan berpindah ke mode dengar terus. */
  const releaseVoice = () => {
    pillGuard.current = performance.now() + VOICE_TAP_GUARD_MS
    setHolding(false)
    voice.release((t) => { if (t) processVoice(t) })
  }
  /* Ketuk batang suara (mode dengar terus): proses ucapan; bila belum ada ucapan, tutup pil tanpa memproses. */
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
  /* HP: tiap pindah menu/lapisan OneHeader (`viewKey`) memulihkan posisi gulir terakhir layar tujuan dengan
     header menurut posisi itu (besar di paling atas, kecil bila digulir), tanpa animasi tinggi. Di sini hanya laptop. */
  const isDesktop = useIsDesktop()
  const desktopNow = useRef(isDesktop)
  useEffect(() => { desktopNow.current = isDesktop }, [isDesktop])
  /* Pil asisten AI (HP): halaman di belakangnya digelapkan (sama dengan menu tahan tombol Catat) dan
     dikunci supaya tidak bisa digulir. Ketuk bagian gelap, swipe/tombol back (entri riwayat `ai`),
     atau ketuk pil = berhenti mendengarkan. Pil dan latar ditahan 240 ms agar animasi susut ke tombol
     AI (220 ms + ekor) selesai sebelum keduanya dilepas. Berlaku untuk mode tahan dan mode ketik;
     dikte ke kolom tanya lanjutan di kartu jawaban tidak memunculkan pil. */
  const holdUp = voice.on && !dictTo && !isDesktop
  const pillUp = (holdUp || asking) && !isDesktop
  /* Mode pil yang terakhir tampil ditahan selama animasi tutup supaya isinya tidak berganti di tengah susutan. */
  const pillTyping = useRef(false)
  if (pillUp) pillTyping.current = asking
  const pill = useHeldPanel(pillUp || null, () => (reduced() ? 0 : 240))
  const pillScrim = useHeldPanel(pillUp || null, () => (reduced() ? 0 : 240))
  /* Mikrofon hanya berguna bila pengenal suara ada dan pil bisa tampil. */
  const canVoice = voice.supported && !isDesktop
  useViewLayer(pillUp, closeAsk, 'ai')
  useEffect(() => {
    if (!pillScrim.mounted) return undefined
    lockScroll()
    return unlockScroll
  }, [pillScrim.mounted])
  /* Layout menu HP satu saja, apa pun gaya bilahnya: lima menu (Ringkasan, Riwayat, Rencana,
     Kekayaan, Investasi), foto profil di header yang membuka Pengaturan, dan halaman Rencana/Kekayaan langsung.
     Gaya navigasi (Preferensi → Tampilan → Navigasi) hanya mengganti tampilan bilah: `dock` = kapsul
     melayang One UI, `classic` = bilah penuh Material 3. Laptop selalu memakai Rail. */
  const navStyle = useNavStyle()
  const hubNav = !isDesktop
  const navItems = hubNav ? NAV_ITEMS_MOBILE : NAV_ITEMS
  /* Pilihan segmen di menu Rencana dan Kekayaan (HP), diangkat ke sini supaya bertahan saat pindah
     menu. Rencana: `rencSub` anggaran|tabungan (layar kedua seperti tagihan berulang, arus kas, dan saran
     dipegang Rencana sendiri). Kekayaan: `kekSub` wallet|kategori. */
  const [rencSub, setRencSub] = useState('anggaran')
  /* Judul layar kedua Rencana (mis. "Arus kas"), dilaporkan Rencana sendiri.
     Null = halaman utama, jadi header memakai `TITLES`. */
  const [rencTitle, setRencTitle] = useState(null)
  const [kekSub, setKekSub] = useState('wallet')
  const changeTab = useCallback((want) => {
    const k = want
    if (k === tab) return
    const goTab = () => {
      /* Arah geser pindah menu = urutan di `nav/items.js` (sumber tunggal daftar
         menu). Naik urutan → konten masuk dari kanan, turun → dari kiri. */
      setDir(navItems.findIndex(([key]) => key === k) < navItems.findIndex(([key]) => key === tab) ? -1 : 1)
      scrollByTab.current[tab] = window.scrollY
      setTab(k)
      setMounted((m) => (m.includes(k) ? m : [...m, k]))
    }
    /* Form atau lembar yang terbuka di dalam Rencana/Kekayaan punya entri riwayat sendiri, dan entri itu tidak
       dilepas saat halamannya dicopot. Tutup dulu lewat back, baru pindah menu, supaya back berikutnya tidak
       "kosong" dan tidak ada form yang tertinggal terbuka. */
    const layers = hubNav && (tab === 'rencana' || tab === 'kekayaan') ? openLayers() : 0
    if (layers) {
      history.go(-layers)
      afterBack(goTab)
      return
    }
    goTab()
  }, [tab, hubNav, navItems])
  /* Lebar layar berubah saat tab aktif tidak ada di daftar baru (mis. Rencana setelah layar melebar
     ke laptop): pindahkan ke menu yang ada. */
  useEffect(() => {
    if (navItems.some(([key]) => key === tab)) return
    const to = 'ringkasan'
    setTab(to)
    setMounted((m) => (m.includes(to) ? m : [...m, to]))
  }, [navItems, hubNav, tab])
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
  /* Mode pilih Riwayat: header dan dock disembunyikan, bilah aksi massal menggantikannya. */
  /* Keadaan mode pilih Riwayat (null = tidak memilih), dilaporkan Riwayat lewat `onSelecting`. Di HP ia
     mengubah One Header jadi header mode pilih; di laptop hanya menyembunyikan tombol-tombol Dock. */
  const [riwayatPilih, setRiwayatPilih] = useState(null)
  const pilihAktif = !!riwayatPilih && tab === 'riwayat'
  const pil = pilihAktif ? riwayatPilih : null
  const changeLayout = (fn) => {
    const next = fn(layout)
    if (next === layout) return
    setLayout(next)
    writeLayout(userId, next)
  }
  useEffect(() => { if (tab !== 'ringkasan') setEditing(false) }, [tab])
  /* Susunan saat mode atur dibuka, untuk tombol Batal. */
  const layoutAwal = useRef(layout)
  useEffect(() => { if (editing) layoutAwal.current = layout }, [editing]) // eslint-disable-line react-hooks/exhaustive-deps
  /* Mode atur: widget yang sedang dipilih (panel bawah) dan lembar Tambah widget. */
  const [selId, setSelId] = useState(null)
  const [adding, setAdding] = useState(false)
  const [stackSheet, setStackSheet] = useState(false)
  useEffect(() => { if (!editing) { setSelId(null); setAdding(false); setStackSheet(false) } }, [editing])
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
  /* Tujuan tabungan yang langsung dibuka ke form Tambah dana (dari kartu
     Ringkasan atau saran). Form dana hidup di dalam panel Tujuan dan punya
     entri riwayatnya sendiri, jadi tidak perlu penanganan back tambahan. */
  const [goalFocus, setGoalFocus] = useState(null)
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
  const [saldoWallet, setSaldoWallet] = useState(null)
  const [focusDebt, setFocusDebt] = useState(null)
  /* Perintah suara hutang/piutang: { action:'add', prefill } atau { action:'pay', debtId, amount, walletId }. */
  const [debtVoice, setDebtVoice] = useState(null)
  /* Nomor permintaan AI terakhir: jawaban lama yang datang terlambat tidak boleh
     menimpa ucapan yang lebih baru. */
  const niatSeq = useRef(0)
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
  // Panel lain (Catat, ubah transaksi, sheet) memakai `anim-swipe-out` 240 ms
  // → tahan 260. Asal animasi dibersihkan saat panel dilepas.
  const { data: panel, closing } = useHeldPanel(panelNow, () => (panelOrigin ? 460 : 260), () => {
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
    due, debtDue, debtTile,
    accName, kelompok, catName, catIcon, invName, balances, goals, rules,
    insights, status, cashflow, cycleDays, cycleTotals, cycleNext,
    tagihan, kategoriTop, bulanIni, mingguIni, rajin, investTren,
    jatah, cepat, rasio, langganan, boros,
    urgentInsights, cycleInsights, hasCycle, hasSaran,
    saranNarasi, profileSummary,
  } = useDashboardData({ userId, base, loaded, masked, hiddenInsights, saranAi, setSaranAi })

  /* Tutup form Catat: dari hasil pencarian kembali ke pencarian; selain itu
     menutup panel seperti biasa. */
  const leaveTransfer = () => { if (fromSearch.current) goBack(); else close() }
  const close = () => { fromMenu.current = false; menuPage.current = 'main'; fromSearch.current = false; setPanel(null); setScanPrefill(null); setImportFile(null); setSaldoWallet(null); setSearchQuery(''); setCategoryPrefill(null); setWalletPrefill(null); setBudgetPrefill(null); setBatch(null); setDebtVoice(null) }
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
  /* Tombol kamera di kolom cari (di atas kartu): buka pemindai struk dengan kamera langsung menyala,
     bukan layar pilihan kamera/galeri. Penanda dibersihkan begitu panel scan ditutup. */
  const [scanCamera, setScanCamera] = useState(false)
  const openScanCamera = () => {
    if (voice.on) voice.cancel()
    setScanPrefill(null)
    setScanCamera(true)
    setPanel('scan')
  }
  useEffect(() => { if (panelNow !== 'scan' && scanCamera) setScanCamera(false) }, [panelNow, scanCamera])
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

  /* Hapus/urungkan, aksi massal, duplikat, ubah, lewati jadwal, dan keluar:
     `useTxActions` (pages/dashboard/useTxActions.js). */
  const { remove, bulkDelete, bulkCategory, duplicateTx, duplicateFromSearch, onEdit, skipDue, signOut } = useTxActions({
    userId, session, everyWallet, archived, queue, load, close,
    setError, setEditTx, setPanel, setScanPrefill, fromSearch,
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

  /* Widget Catat cepat: form Catat terisi nominal, catatan, kategori, dan wallet kebiasaan. Tidak pernah
     langsung menyimpan: pengguna memeriksa lalu menyimpan sendiri. Kategori/wallet yang sudah dihapus dilewati. */
  const openQuickEntry = (q) => {
    if (!loaded) return
    setScanPrefill({
      kind: 'pengeluaran',
      amount: q.amount,
      note: q.note,
      ...(base.categories.some((c) => c.id === q.categoryId) ? { categoryId: q.categoryId } : {}),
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
    voiceAnswer, setVoiceAnswer, setCategoryPrefill, setWalletPrefill, setBudgetPrefill,
    setDebtVoice, setError, setScanPrefill, setSearchQuery, setPanel,
    niatSeq, lastTurn, turns, openVoiceMenu, onEdit, remove, startVoice, tapVoice,
    setBatch, setFocusDebt,
  })

  /* Panel impor dibuka dari menu Kelola, atau langsung dengan sebuah berkas
     kalau pengguna memilih file dari luar (mis. hasil unduhan bank). */
  const openImport = (file = null) => {
    if (!loaded) return
    setImportFile(file)
    setPanel('impor')
  }

  /* Ekspor CSV dari Pengaturan → Data & Cadangan: seluruh transaksi, tanpa
     filter. Laporan PDF ada di lembar unduh Riwayat. Galat dilempar ke Settings. */
  const exportAll = async () => {
    const countInv = localStorage.getItem('avara:inv:count') !== 'off'
    const items = [
      ...sortedTxs.map((t) => ({ ...t, type: t.kind })),
      ...(countInv ? view.trades.map((t) => ({ ...t, type: 'investasi' })) : []),
    ]
    if (items.length === 0) throw new Error('Belum ada transaksi untuk diekspor')
    downloadCsv('riwayat-lintas-bulan.csv', CSV_HEADER, csvRows(items, { cat: catName, wallet: accName, inv: invName }))
    toast.success(`${items.length} transaksi diekspor`, { id: 'csv', duration: 2500 })
  }

  /* "Sisihkan" membuka panel Tujuan tabungan langsung di form Tambah dana
     (lihat `SavingsGoals`). Alokasi bukan transaksi, jadi tidak lewat form Catat.
     Tujuan lama yang belum diubah ke alokasi hanya membuka daftar, tempat tombol
     "Ubah ke alokasi" berada. */
  const openGoalAlloc = (goal) => {
    if (!goal) return
    setGoalFocus(goal.id)
    openPanelFrom(null, 'tujuan')
  }

  /* Aksi saran memakai jalur yang sudah ada: panel yang sama, alur konfirmasi
     tagihan yang sama, dan prefill transfer tujuan yang sama. Tidak ada layar
     baru yang harus dijaga sendiri. */
  const runInsight = (item) => {
    const action = item?.action
    if (!action) return
    if (action.kind === 'panel') return setPanel(action.panel)
    if (action.kind === 'jadwal') {
      setRecurDraft(action.draft ?? null)
      return setPanel('berulang')
    }
    if (action.kind === 'search') {
      setSearchQuery(action.query || '')
      return setPanel('cari')
    }
    if (action.kind === 'allocate') {
      close()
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
     bergeser sejak dibuka (halaman menggulir). */
  const openPanelFrom = (el, key) => {
    const r = el?.getBoundingClientRect?.()
    const ok = r && r.width > 0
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
     online mengikuti pintu masuk aslinya (Rencana/Kekayaan lewat `openFromHub`). */
  const guideOpen = (key) => {
    if (!loaded) return
    if (key === 'transaksi') openAdd()
    else if (key === 'wallet') { setWalletPrefill(null); setPanel('wallet') }
    else if (key === 'kategori') { setCategoryPrefill(null); setPanel('kategori') }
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


  const recent = groupByDay(sortedTxs.slice(0, Number(sizeOf(layout, 'terbaru')) || 5))

  /* ===== Kartu Ringkasan yang bisa diatur =====
     `renderWidget` menggambar satu kartu; urutan, ukuran, dan tumpukannya
     diputuskan `plan()` di lib/ringkasan.js. Kartu tanpa data (mis. Hutang saat
     belum ada hutang) tidak masuk `avail`, jadi tidak muncul dan tidak ikut
     mode atur. */
  const hasDebtCard = debtTile.piutangPct !== null
  const avail = new Set([
    'kekayaan', 'terbaru',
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
    ...(langganan.count > 0 ? ['langganan'] : []),
    ...(boros ? ['boros'] : []),
  ])
  const lay = plan(layout, avail)
  const rows = editing ? [] : toRows(lay.shown)
  /* Tumpukan tampil sebagai satu kartu (id = anggota pertamanya); `movable` memuat semua anggotanya. */
  const movable = new Set(lay.shown.flatMap((it) => (it.kind === 'stack' ? it.ids : [it.id])))
  const shownIds = lay.shown.map((it) => it.id)
  const pairs = pairMap(lay.shown)
  const selected = editing && selId && shownIds.includes(selId) ? selId : null
  const selectedItem = selected ? lay.shown.find((it) => it.id === selected) : null
  const hideWidget = (id) => {
    changeLayout((l) => toggleHidden(l, id))
    setSelId((cur) => (cur === id ? null : cur))
  }
  /* Tumpukan: setelah dibuat, panel berpindah ke tumpukannya (kartu pertamanya bisa bukan yang tadi dipilih). */
  const stackSelected = (others) => {
    const next = stackWith(layout, selected, others, avail)
    if (next === layout) return
    changeLayout(() => next)
    setSelId(stackOf(next, selected)?.find((x) => avail.has(x) && !next.hidden.includes(x)) ?? selected)
  }
  const leaveSelected = (id) => {
    const rest = selectedItem.ids.filter((x) => x !== id)
    changeLayout((l) => leaveStack(l, id))
    setSelId(rest.length >= 2 ? rest[0] : id)
  }
  const splitSelected = () => changeLayout((l) => unstack(l, selected))
  const candidates = selected ? stackCandidates(layout, selected, avail) : []

  /* Kartu Ringkasan yang bisa diatur: `createWidgetRenderer` (pages/dashboard/RingkasanWidgets.jsx). */
  const { renderItem } = createWidgetRenderer({
    setPanel, base, cashflow, cycleDays, cycleTotals, cycleNext, cycleInsights, status,
    runInsight, budgetPct, budgetLimit, budgetUsed, needOnline,
    wealthSeries, wealthTotal, wealthMonth, total, investTotal, groupNow, openPanelFrom,
    debtTile, goals, balances, layout, openGoalAlloc, groupParts, name, tagihan, openFromHub,
    kategoriTop, changeTab, bulanIni, mingguIni, investTren, jatah, cepat, openQuickEntry,
    rasio, langganan, boros, rajin, openAdd, recent, accounts,
    accName, kelompok, catName, catIcon, onEdit,
  })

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
        const next = neighbor(navItems.map(([key]) => key), tab, step)
        if (next) changeTab(next)
      },
    })
  }, [tab, panelNow, editing, changeTab, navItems])

  /* Header HP memakai judul layar kedua saat submenu Rencana terbuka. `viewKey`
     ikut berubah supaya tiap lapisan punya posisi gulir sendiri yang diingat (kembali dari submenu
     mendarat di tempat semula), sama seperti pindah menu. */
  const headerTitle = tab === 'rencana' && rencTitle ? rencTitle : (TITLES[tab] ?? '')

  return (
    <div>
      <Rail tab={tab} onTab={changeTab} name={name} avatar={avatar} onSettings={openSettings} />

      <div className="mx-auto w-full max-w-[1100px] px-3 pb-[calc(9rem+env(safe-area-inset-bottom))] pt-0 lg:mx-0 lg:ml-[272px] lg:px-8 lg:pb-12 lg:pt-6">
        {/* HP: header menempel di atas saat gulir (latar --base opak, z-30 di bawah dock z-40 dan
            Modal z-50). Laptop tetap statis. Foto profil: di HP ia di kanan baris aksi (`ProfileButton`, buka
            Pengaturan) untuk kedua gaya bilah; di laptop ia tombol Pengaturan di Rail. Kolom Cari (`fold`) ikut terlipat saat header
            kecil dan digantikan ikon cari di kanan baris aksi (slot `right`, muncul lewat
            `data-mini` dari OneHeader). */}
        {!isDesktop ? (
        <>
          <OneHeader
            windowScroll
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
                <button type="button" disabled={!loaded} onClick={() => { if (voice.on) voice.cancel(); setPanel('cari') }} aria-label="Cari transaksi"
                        className={ICON_BTN + ' hdr-pop'}>
                  <Icon name="search" size={20} />
                </button>
                {hubNav && <ProfileButton avatar={avatar} name={name} disabled={!loaded} onOpen={openSettings} />}
              </>
            )}
            fold={(
              <div className={pil ? 'hidden' : undefined}>
              <div className="voice-shell mb-3 h-14 rounded-full">
                <div className="flex h-full items-center rounded-full bg-white pl-1 pr-1.5">
                  <button type="button" disabled={!loaded} onClick={() => { if (voice.on) voice.cancel(); setPanel('cari') }} aria-label="Cari transaksi"
                          className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-full pl-4 text-left text-[16px] text-muted disabled:cursor-not-allowed disabled:opacity-60">
                    <Icon name="search" size={20} />
                    <span className="truncate">Cari transaksi</span>
                  </button>
                  <button type="button" disabled={!loaded} onClick={openScanCamera} aria-label="Scan struk dengan kamera"
                          className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-brand-600 disabled:cursor-not-allowed disabled:opacity-60">
                    <Icon name="camera" size={22} />
                  </button>
                </div>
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
          <div hidden={tab !== 'riwayat'} className={tab === 'riwayat' ? (tabAnim ? tabAnim + ' ' : '') + 'rise-stagger' : undefined}>
            <Riwayat liveGroup={groupNow} onSelecting={setRiwayatPilih} onEdit={onEdit} onBulkDelete={bulkDelete} onBulkCategory={bulkCategory} onDuplicate={duplicateTx} userName={name} userEmail={session.user.email} categories={base.categories} wallets={everyWallet} investments={view.investments}
                     trades={view.trades} txs={sortedTxs} openings={base.openings}
                     liveSaldo={total} liveInvest={investTotal} />
          </div>
        )}

        {mounted.includes('investasi') && (
          <div hidden={tab !== 'investasi'} className={tab === 'investasi' ? (tabAnim ? tabAnim + ' ' : '') + 'rise-stagger' : undefined}>
            <Investasi userId={userId} holdings={holdings} wallets={cashAccounts(accounts)} snapshots={base.snapshots} online={online} reload={load} />
          </div>
        )}

        {hubNav && tab === 'rencana' && (
          <div className={(tabAnim ? tabAnim + ' ' : '') + 'rise-stagger'}>
            <HeaderTitleContext.Provider value={headerTitle}>
              <Rencana sub={rencSub} onSub={setRencSub} onTitle={setRencTitle}
                       d={{ userId, base, budgets, accounts, everyWallet, balances, goals, spent, online, load, insights, status, saranNarasi, safe, cycle, cashflow, runInsight, dismissInsight, openCategories, OfflineNote }} />
            </HeaderTitleContext.Provider>
          </div>
        )}

        {hubNav && mounted.includes('kekayaan') && (
          <div hidden={tab !== 'kekayaan'} className={tab === 'kekayaan' ? (tabAnim ? tabAnim + ' ' : '') + 'rise-stagger' : undefined}>
            <Kekayaan sub={kekSub} onSub={setKekSub} active={tab === 'kekayaan'} onOpen={openFromHub}
                      d={{ userId, base, accounts, archived, everyWallet, view, sortedTxs, online, load, wealthTotal, net: wealthNet.net, saldo: total, investTotal, groupNow, wealthSeries,
                           cardsCtx: { accName, kelompok, catName, catIcon, invName, onEditTx: onEdit, onCatat: openCatat } }} />
          </div>
        )}

        {tab === 'ringkasan' && (
          <div className={(tabAnim ? tabAnim + ' ' : '') + 'rise-stagger'}>
            <HomeTab d={{
              editing, setEditing, layout, changeLayout, isDefault, defaultLayout,
              queue, due, debtDue, urgentInsights, runInsight, accName, catName, invName,
              online, syncQueue, userId, load, retryItem, removeItem, setConfirmItem, setPanel, catIcon,
              needOnline, skipDue, setFocusDebt, lay, renderItem, selected, setSelId, hideWidget,
              moveWidget, moveTo, movable, rows,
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
                       canStack={candidates.length > 0} onStack={() => setStackSheet(true)} />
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
                      onClose={() => setAdding(false)} />
          )}
        </>
      )}
      {!editing && !pilihAktif && <Dock tab={tab} onTab={changeTab} onAdd={openAdd} onQuick={openQuick}
            variant={navStyle === 'dock' ? 'dock' : 'classic'} items={navItems}
            hintReady={loaded && !panel}
            onVoice={voice.supported ? startVoice : undefined} onVoiceTap={openAsk} onVoiceRelease={releaseVoice}
            voiceDisabled={!loaded} voiceOn={pillUp || pill.mounted} />}
      {/* Guide: tur dengan sorotan + sambutan untuk pengguna baru (belum punya transaksi). */}
      <GuideHost userId={userId} loaded={loaded} fresh={sortedTxs.length === 0}
                 blocked={!!panel || editing || !!pilihAktif} tab={tab} onTab={changeTab}
                 panelKey={panelNow} actions={{ open: guideOpen, close: guideClose, openGuide: guideBack }} />

      {panel && loaded && (
        <DashboardPanels {...{
          OfflineNote, accName, kelompok, accounts, archived, avatar, balances,
          base, batch, bersamaDetail, budgets, budgetMap, budgetPrefill, cashflow,
          catIcon, catName, categoryPrefill, close, closing, confirmItem, confirmTitle,
          cycle, debtVoice, dismissInsight, editTx, everyWallet, exportAll,
          focusDebt, fromMenu, fromOrigin, goBack, groupNow, groupParts,
          holdings, importFile, insights, invName, investTotal, kelolaTab,
          leaveTransfer, load, menuPage, menuY, name, needOnline, online, openCategories,
          openFromSearch, scanCamera, goals, goalFocus, setGoalFocus, openImport, panel, panelOrigin, panelOriginEl,
          profileSummary, remove, rules, runInsight, safe, saldoWallet, saranNarasi, status,
          saved, scanPrefill, searchFilter, searchQuery, session, setBersamaDetail,
          setConfirmItem, setDebtVoice, setFocusDebt, setPanel, setScanPrefill, setSearchFilter,
          setSearchQuery, settingsPage, signOut, sortedTxs, spent, total,
          userId, view, walletPrefill, wealthNet, wealthTotal,
          bulkDelete, bulkCategory, duplicateFromSearch, recurDraft, setRecurDraft,
        }} />
      )}

      {pillScrim.mounted && !isDesktop && (
        <button type="button" aria-label="Tutup asisten AI" tabIndex={-1} onClick={() => { if (!canDismiss()) return; if (asking) closeAsk(); else if (voice.on) voice.cancel() }}
                className={'scrim touch-none fixed inset-0 z-[47] cursor-default bg-black/25 '
                  + (pillScrim.closing ? 'anim-fade-out pointer-events-none' : 'anim-fade pointer-events-auto')} />
      )}
      {pill.mounted && !isDesktop && (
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
      {voiceAnswer && <VoiceAnswerCard answer={voiceAnswer} onPick={pickVoice} onAction={actVoice} onOpenTx={onEdit} onAsk={sendAsk}
                                       voice={voice} text={askText} onText={setAskText}
                                       dictating={dictTo === 'lanjut' && voice.on}
                                       onMic={canVoice ? () => startDictation('lanjut') : undefined}
                                       onStopMic={stopDictation}
                                       hidden={holdUp || pill.mounted}
                                       canAgain={canVoice}
                                       accName={accName} catName={catName} catIcon={catIcon} invName={invName}
                                       onClose={() => { niatSeq.current += 1; if (dictRef.current) finishDictation(''); setAskText(''); setVoiceAnswer(null) }} />}
    </div>
  )
}
