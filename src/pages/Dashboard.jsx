import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/data/supabase'
import { maskedRingkas, maskedRupiah, rupiah, useMasked } from '../lib/util/format'
import { downloadCsv, fetchAllTransactions } from '../lib/impor/csv'
import { backupNow, autoEnabled, isDue, silentAllowed, markSilentFail, canRemind } from '../lib/data/backup'
import { buildHoldings, totalOf } from '../lib/finance/investasi'
import {
  isNetworkError, usePending, syncQueue, project, saveCache, loadCache,
  retryItem, removeItem, clearQueue, readProfile, saveProfile,
} from '../lib/data/offline'
import { btn, btn2, card } from '../lib/view/ui'
import Modal from '../components/ui/Modal'
import BudgetChart from '../components/budget/BudgetChart'
import DueCard from '../components/budget/DueCard'
import PendingCard from '../components/transaction/PendingCard'
import DataStatus from '../components/layout/DataStatus'
import Icon from '../components/ui/Icon'
import OneHeader, { useIsDesktop } from '../components/layout/OneHeader'
import { HeaderTitleContext } from '../components/layout/KelolaHead'
import { computeBootFacts, saveBootInsight } from '../lib/view/bootInsight'
import Dock from '../components/layout/Dock'
import Rail from '../components/layout/Rail'
import { NAV_ITEMS, NAV_ITEMS_MOBILE } from '../components/layout/items'
import ProfileButton from '../components/layout/ProfileButton'
import Settings from '../components/settings/Settings'
import Investasi from './Investasi'
import Rencana from './Rencana'
import Kekayaan from './Kekayaan'
import Riwayat from './Riwayat'
import Bersama from './Bersama'
import { toast, useToastFrom } from '../lib/view/toast'
import { isGuest } from '../lib/auth/guest'
import TxRow from '../components/transaction/TxRow'
import { dayLabel, groupByDay, newestFirst } from '../lib/util/dates'
import { ask } from '../lib/view/confirm'
import { CSV_HEADER, csvRows, deleteEffects } from '../lib/finance/riwayat'
import { groupShares } from '../lib/data/local'
import { kelompokMap, mergeInduk, walletLabels } from '../lib/finance/walletInduk'
import { mergeKartu } from '../lib/finance/walletKartu'
import { cycleFor, safeToSpend } from '../lib/finance/budget'
import { netWorth, monthChange } from '../lib/finance/networth'
import { learnRules } from '../lib/finance/rules'
import { withBuiltinIcons } from '../lib/finance/kategoriIkon'
import { afterBack, openLayers, pushLayer, strayViews, useLayerBack, useViewLayer } from '../lib/view/history'
import { useHeldPanel } from '../lib/view/panel'
import { reduced } from '../lib/view/smooth'
import { lockScroll, unlockScroll } from '../lib/view/scrolllock'
import { useVoice } from '../lib/view/voice'
import VoicePill from '../components/ui/VoicePill'
import { dismissAllowed, joinDraft, VOICE_TAP_GUARD_MS } from '../lib/view/voicePill'
import { parseVoice, parseVoiceBatch } from '../lib/chat/voiceCapture'
import { parseDebtVoice } from '../lib/chat/voiceDebt'
import { askNiat, needsNiat } from '../lib/chat/voiceNiat'
import { noteHit, readLessons, recallLesson } from '../lib/chat/voiceLearn'
import { kamusStale, readKamus, refreshKamus, withLearn } from '../lib/chat/voiceKamus'
import { guessLocal, readWords } from '../lib/chat/voiceWords'
import { aiRoute, splitWake, VOICE_EXAMPLE } from '../lib/chat/voiceWake'
import { askVoice, followChips } from '../lib/chat/voiceAsk'
import { cariAnswer } from '../lib/chat/voiceCari'
import { parseMenuVoice } from '../lib/chat/voiceMenu'
import { applyAliases, readAliases, saveAlias } from '../lib/chat/voiceAlias'
import VoiceAnswerCard from '../components/ui/VoiceAnswerCard'
import { stopSpeak } from '../lib/view/speak'
import { aiOn } from '../lib/view/avaraAi'
import { CONTEXT_MS, askRapi, needsRapi, recallRapi, saveRapi } from '../lib/chat/voiceRapi'
import { askTanya, historyFor, pushTurn, readTanya, runPlan, usesTanya } from '../lib/chat/voiceTanya'
import { attachSwipe, neighbor } from '../lib/view/swipe'
import { useNavStyle } from '../lib/view/navStyle'
import NavDebug from '../components/layout/NavDebug'
import WealthHero from '../components/wallet/WealthHero'
import GoalCard from '../components/budget/GoalCard'
import DebtTile from '../components/debt/DebtTile'
import BersamaTile from '../components/group/BersamaTile'
import { BorosTile, BulanTile, CatatTile, CepatTile, InvestasiTile, JatahTile, KategoriTile, LanggananTile, MingguTile, RasioTile, TagihanTile } from '../components/ringkasan/Tiles'
import { dailyAllowance, investTrend, monthSpend, noteStreak, quickEntries, savingsRate, subscriptions, topCategories, upcomingBills, weekBars, weekdaySpend } from '../lib/finance/widgetData'
import { debtSplit } from '../lib/finance/tile'
import DashWallets from '../components/wallet/DashWallets'
import SaranCard from '../components/budget/SaranCard'
import CashflowCard from '../components/budget/CashflowCard'
import CycleCard from '../components/budget/CycleCard'
import { buildInsights, buildStatus } from '../lib/finance/insights'
import { askSaran } from '../lib/finance/statusAi'
import { withGoalProgress } from '../lib/finance/goals'
import { forecast } from '../lib/finance/cashflow'
import { spendByDay, cycleFlow, nextCycleStart } from '../lib/finance/harian'
import { navTransition } from '../lib/view/vt'
import CardStack from '../components/wallet/CardStack'
import { AddSheet, EditActions, EditCanvas, EditEntry, EditPanel, EditTop, HoldToEdit } from '../components/budget/RingkasanEditor'
import {
  WIDGETS, defaultLayout, isDefault, moveTo, moveWidget, plan, readLayout,
  pairMap, setSize, setStack, setTujuan, sizeOf, stackGroups, toRows, toggleHidden, writeLayout,
} from '../lib/finance/ringkasan'
import DashboardPanels from './dashboard/DashboardPanels'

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
const EMPTY = {
  accounts: [], openings: [], txs: [], categories: [], investments: [],gtx: [],
  trades: [], budgets: [], snapshots: [], recurring: [], profile: null, debts: [], goals: [], goalEntries: [],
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

/* Narasi AI disimpan per pengguna dan per kondisi siklus. Key-nya memuat angka
   yang dipakai, jadi begitu data berubah narasi lama tidak ditampilkan lagi. */
const saranAiKey = (uid) => `avara:saran:ai:${uid}`
const readSaranAi = (uid) => {
  try { return JSON.parse(localStorage.getItem(saranAiKey(uid)) || 'null') } catch { return null }
}
const writeSaranAi = (uid, value) => {
  try { localStorage.setItem(saranAiKey(uid), JSON.stringify(value)) } catch { /* penyimpanan penuh */ }
}

/* Saldo awal tiap wallet beserta induknya (`induk_id`, lihat docs/kantong.md). Kolom `induk_id` baru ada setelah
   migrasi kantong_induk_id dijalankan; sebelum itu pembacaan jatuh ke saldo awal saja supaya daftar wallet tidak
   kosong karena galat. Kolom kartu (`kartu_akhir`, `warna`, `desain`; docs/kartu-wallet.md) diperlakukan sama:
   bila migrasinya belum jalan, pembacaan mundur satu langkah ke pilihan kolom sebelumnya. */
async function fetchOpenings() {
  const r = await supabase.from('accounts').select('id, opening_balance, induk_id, kartu_akhir, warna, desain')
  if (!r.error || !/kartu_akhir|warna|desain|induk/i.test(r.error.message || '')) return r
  const r2 = await supabase.from('accounts').select('id, opening_balance, induk_id, kartu_akhir, warna')
  if (!r2.error || !/kartu_akhir|warna|induk/i.test(r2.error.message || '')) return r2
  const r3 = await supabase.from('accounts').select('id, opening_balance, induk_id')
  if (!r3.error || !/induk/i.test(r3.error.message || '')) return r3
  return supabase.from('accounts').select('id, opening_balance')
}

export default function Dashboard({ session, onReady }) {
  const userId = session.user.id
  const [base, setBase] = useState(() => ({ ...EMPTY, profile: readProfile(userId) }))
  const [confirmItem, setConfirmItem] = useState(null)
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
  const changeLayout = (fn) => {
    const next = fn(layout)
    if (next === layout) return
    setLayout(next)
    writeLayout(userId, next)
  }
  useEffect(() => { if (tab !== 'ringkasan') setEditing(false) }, [tab])
  /* Mode atur: widget yang sedang dipilih (panel bawah) dan lembar Tambah widget. */
  const [selId, setSelId] = useState(null)
  const [adding, setAdding] = useState(false)
  useEffect(() => { if (!editing) { setSelId(null); setAdding(false) } }, [editing])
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
  const load = useCallback(async () => {
    const fromCache = async () => {
      const c = await loadCache(userId)
      if (c?.data) { setBase({ ...EMPTY, ...c.data, categories: withBuiltinIcons(c.data.categories ?? []) }); setCachedAt(c.at) }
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
      fetchOpenings(),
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
      supabase.from('savings_goal_entries').select('id, goal_id, account_id, amount, entry_date, note, created_at'),
    ])
    if (results.some((r) => isNetworkError(r.error))) return fromCache()

   const [a, o, c, i, tr, b, s, rc, pf, gt, db, gl, ge] = results
    const err = results.find((r) => r.error)?.error
    setError(err ? err.message : '')
    const data = {
      accounts: mergeKartu(mergeInduk(a.data ?? [], o.data ?? []), o.data ?? []),
      openings: o.data ?? [],
      txs,
      categories: withBuiltinIcons(c.data ?? []),
      investments: i.data ?? [],
      trades: tr.data ?? [],
      budgets: b.data ?? [],
      snapshots: s.data ?? [],
      recurring: rc.data ?? [],
      profile: pf.data ?? null,
      gtx: gt.data ?? [],
      debts: db.data ?? [],
      goals: gl.data ?? [],
      goalEntries: ge.data ?? [],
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
      occurred_time: t.occurred_time ?? null,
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
          occurred_time: t.occurred_time ?? null,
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

  /* Duplikat dari panel Cari: back dari form kembali ke Cari. */
  const duplicateFromSearch = (t) => {
    if (!usesArchived(t)) fromSearch.current = true
    duplicateTx(t)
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
    if (guest) await supabase.rpc('wipe_my_data', { p_all: true })
    if (queue.length > 0) clearQueue(userId)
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

  /* Pil "bulan ini" di kartu Total Kekayaan: butuh semua snapshot (bukan 8 titik grafik)
     supaya akhir bulan lalu ikut terbaca. Titik hari ini memakai angka hidup. */
  const wealthMonth = useMemo(() => {
    const rows = (base.snapshots || [])
      .filter((s) => s.day)
      .map((s) => ({ day: s.day, val: Number(s.saldo || 0) + Number(s.investasi || 0) + groupNow }))
    return monthChange(rows, wealthTotal, new Date().toLocaleDateString('en-CA'))
  }, [base.snapshots, groupNow, wealthTotal])

  const budgetMap = Object.fromEntries(
    base.budgets.map((b) => [b.category_id, { limit: Number(b.amount), spent: spent[b.category_id] ?? 0 }])
  )
  /* Angka total dipakai dua tempat: cincin anggaran di Ringkasan dan "Aman
     sampai gajian". Anggaran bernilai 0 tidak dihitung, sama dengan daftar
     per kategori. */
  const budgetLimit = base.budgets.reduce((s, b) => s + Math.max(0, Number(b.amount || 0)), 0)
  const budgetUsed = base.budgets.reduce((s, b) => s + (Number(b.amount || 0) > 0 ? (spent[b.category_id] ?? 0) : 0), 0)
  const budgetPct = budgetLimit ? (budgetUsed / budgetLimit) * 100 : 0
  /* "Aman sampai gajian" hanya masuk akal kalau ada anggaran. Pengeluaran
     yang dihitung adalah yang punya baris anggaran, sama dengan total cincin. */
  const safe = safeToSpend(budgetLimit, budgetUsed, cycle)

  const today = new Date().toLocaleDateString('en-CA')
  const due = base.recurring.filter((r) => r.active && r.next_due <= today)
  const debtDue = (view.debts || []).filter((d) => {
    if (d.status === 'paid') return false
    if (!d.due_date) return false
    return d.due_date <= today
  }).sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''))

  /* Label wallet "Induk · Kantong" (docs/kantong.md fase 2); `kelompok` mengenali transfer "Pindah kantong". */
  const accName = walletLabels(everyWallet)
  const kelompok = kelompokMap(everyWallet)
  const catName = Object.fromEntries(base.categories.map((c) => [c.id, c.name]))
  const catIcon = Object.fromEntries(base.categories.map((c) => [c.id, c.icon]))
  const invName = Object.fromEntries(base.investments.map((i) => [i.id, i.name]))
  /* Saldo per wallet untuk progres tujuan tabungan (sumber angka yang sama
     dengan Total Saldo). */
  const balances = Object.fromEntries(accounts.map((a) => [a.id, Number(a.balance) || 0]))
  /* Tujuan tabungan + dana yang dialokasikan (`saved`, `byWallet`, `lastDeposit`).
     Alokasi hanya label di atas saldo wallet, jadi `balances` tidak berubah. */
  const goals = useMemo(
    () => withGoalProgress(base.goals, base.goalEntries, balances),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base.goals, base.goalEntries, accounts],
  )
  /* Aturan merchant untuk catat cepat. 300 transaksi terakhir cukup dan
     menjaga perhitungan tetap murah di HP. */
  const rules = useMemo(() => learnRules(sortedTxs.slice(0, 300)), [sortedTxs])

  /* Saran dan perkiraan arus kas dihitung dari data yang sudah dimuat — tanpa
     query atau tabel baru. Keduanya fungsi murni, jadi hasilnya sama untuk data
     yang sama dan bisa diuji di `tests/test-insights.mjs` / `test-cashflow.mjs`. */
  const todayKey = new Date().toLocaleDateString('en-CA')
  const { insights, status } = useMemo(() => {
    const input = {
      txs: view.txs,
      budgets: base.budgets,
      categories: base.categories,
      spent,
      cycle,
      safe,
      recurring: base.recurring,
      debts: view.debts || [],
      goals,
      balances,
      paydayDay: base.profile?.payday_day ?? null,
      today: todayKey,
    }
    const fmt = masked ? maskedRupiah : rupiah
    return {
      insights: buildInsights(input, new Date(), { fmt, hidden: hiddenInsights }),
      status: buildStatus(input, new Date(), { fmt, short: masked ? maskedRingkas : undefined }),
    }
  },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [view.txs, base.budgets, base.categories, base.recurring, view.debts, goals,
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

  /* Isi tab Arus kas di kartu Siklus ini: strip pengeluaran 12 hari terakhir, total masuk/keluar
     siklus, dan tanggal gajian berikutnya. Semuanya dari transaksi yang sudah dimuat. */
  const cycleDays = useMemo(() => spendByDay(view.txs, new Date(), 12),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view.txs, todayKey])
  const cycleTotals = useMemo(() => cycleFlow(view.txs, cycle),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view.txs, cycle.start, cycle.end])
  const cycleNext = nextCycleStart(cycle)

  /* Data enam widget One UI tambahan (lib/finance/widgetData.js). Semua dari data yang sudah dimuat. */
  const tagihan = useMemo(() => upcomingBills({ recurring: base.recurring, debts: view.debts || [], catName, today: todayKey }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base.recurring, view.debts, base.categories, todayKey])
  const kategoriTop = useMemo(() => topCategories(view.txs, todayKey, catName),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view.txs, base.categories, todayKey])
  const bulanIni = useMemo(() => monthSpend(view.txs, todayKey), [view.txs, todayKey])
  const mingguIni = useMemo(() => weekBars(view.txs, todayKey), [view.txs, todayKey])
  const rajin = useMemo(() => noteStreak(view.txs, todayKey), [view.txs, todayKey])
  const investTren = useMemo(() => investTrend(base.snapshots, investTotal, todayKey),
    [base.snapshots, investTotal, todayKey])

  /* Lima widget dari mockup "widget usulan": Jatah harian, Catat cepat, Rasio menabung, Langganan bulanan,
     Hari paling boros. Juga dari data yang sudah dimuat, tanpa query baru. */
  const jatah = dailyAllowance(safe, cycle)
  const cepat = useMemo(() => quickEntries(view.txs, todayKey, catName),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view.txs, base.categories, todayKey])
  const rasio = useMemo(() => {
    const before = new Date(cycle.start + 'T00:00:00')
    before.setDate(before.getDate() - 1)
    return savingsRate(view.txs, cycle, cycleFor(base.profile?.payday_day, before))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.txs, cycle.start, cycle.end, base.profile?.payday_day])
  const langganan = useMemo(() => subscriptions(base.recurring, catName),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base.recurring, base.categories])
  const boros = useMemo(() => weekdaySpend(view.txs, todayKey), [view.txs, todayKey])

  /* Pembagian tiga zona Ringkasan. Saran `urgent` naik ke zona "Hari ini"
     karena itu yang perlu ditindak sekarang; sisanya masuk widget "Saran".
     Dengan begitu tidak ada saran yang tampil dua kali. */
  const urgentInsights = insights.filter((i) => i.tone === 'urgent').slice(0, 2)
  const cycleInsights = insights.filter((i) => i.tone !== 'urgent')
  /* Anggaran dan Saran punya kartu sendiri, jadi "Siklus ini" hanya ada bila arus kas punya isi. */
  const hasCycle = cashflow.enough
  const hasSaran = !!status || cycleInsights.length > 0

  /* Narasi AI hanya untuk angka yang sedang tampil. Saat mode privasi menyala,
     kalimat AI disembunyikan juga — teks bebas tidak bisa disamarkan per digit. */
  const saranKey = status && !masked
    ? [cycle.start, todayKey, status.tone, status.facts.pengeluaran, status.facts.pemasukan, status.facts.hariTersisa].join('|')
    : ''
  const saranNarasi = saranKey && saranAi?.key === saranKey ? saranAi.text : ''

  useEffect(() => {
    if (!saranKey || !status || saranAi?.key === saranKey) return
    if (!aiOn() || !navigator.onLine) return
    let alive = true
    const invoke = (body) =>
      supabase.functions.invoke('paham', { body }).then(({ data, error }) => {
        if (error) throw error
        return data
      })
    askSaran(status, invoke).then((text) => {
      if (!alive || !text) return
      const next = { key: saranKey, text }
      setSaranAi(next)
      writeSaranAi(userId, next)
    })
    return () => { alive = false }
  }, [saranKey, status, userId, saranAi])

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
  const onVoice = async (t, { skipRapi = false } = {}) => {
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
    const heardText = applyAliases(spoken, readAliases(userId), { accounts, categories: base.categories }).text
    const turn = lastTurn.current && Date.now() - lastTurn.current.at < CONTEXT_MS ? lastTurn.current : null
    const prevQ = turn?.q ?? ''
    /* Satu konteks untuk parser lokal, dipakai saat AI gagal maupun untuk pertanyaan balik AI. */
    const voiceCtx = {
      accounts,
      categories: base.categories,
      txs: view.txs,
      budgets: base.budgets,
      payday: base.profile?.payday_day,
      debts: view.debts || [],
      goals,
      recurring: base.recurring || [],
      investments: view.investments || [],
      trades: view.trades || [],
      gtx: base.gtx || [],
      balances,
    }

    /* Kalimat yang tidak sepele dipahami Avara AI: pertanyaan spontan dijawab lewat alat di HP
       (`voiceTanya`), selain itu AI hanya merapikan kalimatnya untuk parser lokal. Ingatan rapian
       tidak dipakai untuk Tanya AI (rencananya bergantung pada riwayat). Perintah menu, chip saran,
       dan kalimat yang sudah jelas langsung ke parser. Gagal/offline/AI mati → kalimat asli. */
    let said = heardText
    let fresh = null
    let planAnswer = null
    const seqStart = ++niatSeq.current
    const isChip = followChips(turn?.follow?.type).some((c) => c.text === heardText)
    if (!skipRapi && !isChip && !parseMenuVoice(heardText) && needsRapi(heardText, prevQ, { accounts, categories: base.categories })) {
      const aiReady = aiOn() && navigator.onLine
      const viaTanya = aiReady && usesTanya(heardText)
      const known = viaTanya ? null : recallRapi(userId, heardText, prevQ)
      if (known) {
        said = known
        noteHit(userId)
      } else if (aiReady) {
        setVoiceAnswer({ title: 'Memahami ucapan', value: 'Sebentar…', detail: 'Avara AI memahami kalimatmu.', loading: true })
        const invoke = (body) =>
          supabase.functions.invoke('paham', { body }).then(({ data, error }) => {
            if (error) throw error
            return data
          })
        if (viaTanya) {
          const raw = await askTanya(heardText, { turns: turns.current, accounts, categories: base.categories, txs: view.txs }, invoke)
          if (seqStart !== niatSeq.current) return
          const got = readTanya(raw, { text: heardText, prevQ, history: historyFor(turns.current), accounts, categories: base.categories })
          if (got?.plan?.jenis === 'tanya_balik') {
            /* Pertanyaan balik AI bukan jalan buntu: coba parser lokal dulu. */
            planAnswer = askVoice(heardText, voiceCtx, undefined, turn?.follow ?? voiceAnswer?.follow)
              ?? runPlan(got.plan, { accounts, categories: base.categories, txs: view.txs, payday: base.profile?.payday_day }, new Date(), turn?.follow ?? voiceAnswer?.follow)
          } else if (got?.plan) {
            planAnswer = runPlan(got.plan, { accounts, categories: base.categories, txs: view.txs, payday: base.profile?.payday_day }, new Date(), turn?.follow ?? voiceAnswer?.follow)
          } else if (got?.rapi) {
            fresh = got.rapi
            said = fresh.text
          }
        } else {
          fresh = await askRapi(heardText, { prevQ, accounts, categories: base.categories }, invoke)
          if (seqStart !== niatSeq.current) return
          if (fresh) said = fresh.text
        }
        setVoiceAnswer(null)
      }
    }
    if (planAnswer) {
      const understood = planAnswer.understood && planAnswer.understood !== spoken ? planAnswer.understood : ''
      setVoiceAnswer({ ...planAnswer, heard: spoken, understood, asked: heardText })
      return
    }
    /* Diingat hanya bila parser lokal memahami hasil rapian. */
    const learn = () => { if (fresh) saveRapi(userId, heardText, fresh.text, { prevQ, usedContext: fresh.usedContext }) }

    /* Perintah buka menu dikenali lokal (tanpa AI/token), sebelum pertanyaan dan
       catatan — "buka menu anggaran" bukan pertanyaan anggaran. */
    const menu = parseMenuVoice(said)
    if (menu) { learn(); setVoiceAnswer(null); openVoiceMenu(menu); return }

    const a = askVoice(said, voiceCtx, undefined, turn?.follow ?? voiceAnswer?.follow)
    if (a) learn()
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
    /* Tampilkan apa yang didengar mikrofon (`spoken`) dan, bila berbeda, bagaimana Avara memahaminya
       (`understood`: setelah koreksi, perapi AI, dan perapi ejaan), supaya salah dengar langsung terlihat. */
    if (a) {
      const understood = a.understood || (said !== spoken ? said : '')
      setVoiceAnswer({ ...a, heard: a.heard || spoken, understood: understood && understood !== (a.heard || spoken) ? understood : '', asked: said })
      return
    }

    const d = parseDebtVoice(said, { accounts, debts: view.debts || [] })
    if (d) {
      if (d.kind === 'debtCreate' || d.kind === 'debtPay') {
        learn()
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
      if (b.kind !== 'error') learn()
      if (b.kind === 'batch') { setBatch(b); setVoiceAnswer(null); setPanel('batch'); return }
      if (b.kind === 'clarify') { setVoiceAnswer(b); return }
      setError(b.error)
      return
    }

    const r = parseVoice(said, vctx, today)
    if (r.kind !== 'search' && r.kind !== 'error') learn()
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
      if (opt) { saveAlias(userId, a.heard, opt.kind, opt.id); onVoice(a.text, { skipRapi: true }) }
      return
    }
    if (!opt) {
      if (a.prefill) { setScanPrefill(a.prefill); setPanel('transaksi') }
      return
    }
    /* `scope` (mis. "Semua waktu") hanya melebarkan jawaban, bukan koreksi kata: tidak diingat. */
    if (opt.kind !== 'scope') saveAlias(userId, a.heard, opt.kind, opt.id)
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
  const debtTile = debtSplit(view.debts || [])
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
  const lay = plan(layout, avail, editing)
  const stackList = stackGroups(layout, avail)
  const stackReady = stackList.length > 0
  const rows = editing ? [] : toRows(lay.shown)
  const movable = new Set(lay.shown.map((it) => it.id))
  const shownIds = lay.shown.map((it) => it.id)
  const pairs = pairMap(lay.shown)
  const selected = editing && selId && movable.has(selId) ? selId : null
  const hideWidget = (id) => {
    changeLayout((l) => toggleHidden(l, id))
    setSelId((cur) => (cur === id ? null : cur))
  }

  const renderWidget = (id, size) => {
    switch (id) {
      case 'siklus':
        /* Tanpa judul zona: judulnya membuat kartu ini lebih rendah dari kartu lain
           di tumpukan. Kartunya langsung (bukan dibungkus <section>) supaya `mt-3`
           kartu ikut dinolkan oleh `[&>*]:!mt-0` di tumpukan dan baris Ringkasan.
           Anggaran tidak lagi di sini: ia kartu cincin sendiri (`case 'anggaran'`). */
        return (
            <CycleCard
              panels={{
                'arus-kas': (
                  <CashflowCard embedded forecast={cashflow} onOpen={() => setPanel('arus-kas')}
                                days={cycleDays} flow={cycleTotals} next={cycleNext}
                                paydayDay={base.profile?.payday_day ?? null} />
                ),
              }} />
        )
      case 'saran':
        return (
          <SaranCard insights={cycleInsights} status={status} size={size}
                     onAction={runInsight} onOpen={() => setPanel('saran')} />
        )
      case 'anggaran':
        return <BudgetChart pct={budgetPct} left={budgetLimit - budgetUsed} onOpen={needOnline(() => setPanel('anggaran'))} />
      case 'kekayaan':
        /* Tanpa judul zona: kartunya sudah menulis "Total Kekayaan" sendiri. */
        return (
          <WealthHero series={wealthSeries} total={wealthTotal} change={wealthMonth}
                      saldo={total} investTotal={investTotal} groupNow={groupNow}
                      compact={size === 'compact'} onDetail={(e) => openPanelFrom(e.currentTarget, 'kekayaan')} />
        )
      case 'hutang':
        return <DebtTile split={debtTile} onOpen={() => setPanel('hutang-piutang')} />
      case 'tujuan':
        return (
          <GoalCard goals={goals} balances={balances} tujuanId={layout.tujuanId} size={size}
                    onOpen={(e) => openPanelFrom(e.currentTarget, 'tujuan')} onTransfer={openGoalAlloc} />
        )
      case 'bersama':
        return <BersamaTile total={groupNow} parts={groupParts} name={name}
                            onOpen={(e) => openPanelFrom(e.currentTarget, 'bersama')} />
      case 'tagihan':
        return <TagihanTile bills={tagihan} onOpen={(e) => openFromHub('berulang', e.currentTarget)} />
      case 'kategori':
        return <KategoriTile cats={kategoriTop} onOpen={() => changeTab('riwayat')} />
      case 'bulanan':
        return <BulanTile month={bulanIni} onOpen={() => changeTab('riwayat')} />
      case 'minggu':
        return <MingguTile week={mingguIni} onOpen={() => changeTab('riwayat')} />
      case 'portofolio':
        return <InvestasiTile total={investTotal} trend={investTren} onOpen={() => changeTab('investasi')} />
      case 'jatah':
        return <JatahTile allowance={jatah} onOpen={needOnline(() => setPanel('anggaran'))} />
      case 'cepat':
        return <CepatTile items={cepat} onPick={openQuickEntry} />
      case 'rasio':
        return <RasioTile rate={rasio} onOpen={() => setPanel('arus-kas')} />
      case 'langganan':
        return <LanggananTile subs={langganan} onOpen={(e) => openFromHub('berulang', e.currentTarget)} />
      case 'boros':
        return <BorosTile data={boros} onOpen={() => changeTab('riwayat')} />
      case 'catat':
        return <CatatTile streak={rajin} onOpen={openAdd} />
      case 'terbaru':
        return (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <section className={card + ' hidden md:block'}>
              <h2 className="m-0 mb-1 font-bold">Wallet</h2>
              <DashWallets accounts={accounts} />
            </section>

            <section className="wgt wgt-wide !pb-2.5">
              <div className="flex items-center justify-between">
                <h2 className="m-0 text-[16px] font-extrabold">Transaksi terbaru</h2>
                <button className="min-h-11 cursor-pointer px-1 text-[13px] font-bold text-brand-600" onClick={() => changeTab('riwayat')}>
                  Lihat semua
                </button>
              </div>
              {recent.length === 0 && <p className="text-sm text-muted">Belum ada transaksi.</p>}
              {recent.map((g) => (
                <div key={g.date} className="mt-3">
                  <div className="text-[12px] font-bold text-muted">{dayLabel(g.date)}</div>
                  <div>
                    {g.rows.map((t) => (
                      <TxRow key={t.id} x={t} accName={accName} kelompok={kelompok} catName={catName} catIcon={catIcon} onOpen={onEdit} round />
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
                 slides={it.ids.map((id) => ({ id, label: WIDGETS[id].label, node: renderWidget(id, it.size ?? 'full') }))} />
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
            title={headerTitle}
            subtitle={tab === 'ringkasan' ? `${greet()}, ${name}` : null}
            right={(
              <>
                <button type="button" disabled={!loaded} onClick={() => { if (voice.on) voice.cancel(); setPanel('cari') }} aria-label="Cari transaksi"
                        className={ICON_BTN + ' hdr-pop'}>
                  <Icon name="search" size={20} />
                </button>
                {hubNav && <ProfileButton avatar={avatar} name={name} disabled={!loaded} onOpen={openSettings} />}
              </>
            )}
            fold={(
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
            <Riwayat onScan={openScanCamera} liveGroup={groupNow} onEdit={onEdit} onBulkDelete={bulkDelete} onBulkCategory={bulkCategory} onDuplicate={duplicateTx} userName={name} userEmail={session.user.email} categories={base.categories} wallets={everyWallet} investments={view.investments}
                     trades={view.trades} txs={sortedTxs} openings={base.openings}
                     liveSaldo={total} liveInvest={investTotal} />
          </div>
        )}

        {mounted.includes('investasi') && (
          <div hidden={tab !== 'investasi'} className={tab === 'investasi' ? tabAnim : undefined}>
            <Investasi userId={userId} holdings={holdings} wallets={accounts} snapshots={base.snapshots} online={online} reload={load} />
          </div>
        )}

        {hubNav && tab === 'rencana' && (
          <div className={tabAnim}>
            <HeaderTitleContext.Provider value={headerTitle}>
              <Rencana sub={rencSub} onSub={setRencSub} onTitle={setRencTitle}
                       d={{ userId, base, accounts, everyWallet, balances, goals, spent, online, load, insights, status, saranNarasi, safe, cycle, cashflow, runInsight, dismissInsight, openCategories, OfflineNote }} />
            </HeaderTitleContext.Provider>
          </div>
        )}

        {hubNav && mounted.includes('kekayaan') && (
          <div hidden={tab !== 'kekayaan'} className={tab === 'kekayaan' ? tabAnim : undefined}>
            <Kekayaan sub={kekSub} onSub={setKekSub} active={tab === 'kekayaan'} onOpen={openFromHub}
                      d={{ userId, base, accounts, archived, everyWallet, view, sortedTxs, online, load, wealthTotal, net: wealthNet.net, saldo: total, investTotal, groupNow, wealthSeries,
                           cardsCtx: { accName, kelompok, catName, catIcon, invName, onEditTx: onEdit, onCatat: openCatat } }} />
          </div>
        )}

        {tab === 'ringkasan' && (
          <div className={tabAnim}>
            {/* Mode atur: bilah di paling atas (tidak menempel), dan kartu "Hari ini"
                disembunyikan sementara — isinya tidak bisa diatur, hanya mendorong
                daftar yang sedang diurutkan ke bawah. */}
            {editing && (
              <EditTop onDone={() => setEditing(false)}
                       canReset={!isDefault(layout)} onReset={() => changeLayout(() => defaultLayout())}
                       stack={layout.stack} stackReady={stackReady} groups={stackList}
                       onStack={(on) => changeLayout((l) => setStack(l, on))} />
            )}

            {!editing && (queue.length > 0 || due.length > 0 || debtDue.length > 0 || urgentInsights.length > 0) && (
              <section aria-label="Hari ini" className="mt-4 flex flex-col gap-2 [&>*]:!mt-0">
                {urgentInsights.map((item) => (
                  <button key={item.id} type="button" onClick={() => runInsight(item)}
                          className="wgt wgt-warn flex w-full items-center gap-3 !rounded-[24px] !px-3.5 !py-3 text-left">
                    <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--surface)] text-[var(--amber)]">
                      <Icon name="alert" size={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-bold leading-snug">{item.title}</span>
                      <span className="mt-0.5 block text-[12.5px] font-medium leading-snug text-muted">{item.body}</span>
                    </span>
                    <Icon name="chevron-right" size={14} className="shrink-0 text-muted" />
                  </button>
                ))}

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
                jadi tetap masuk akal setelah urutan diubah. Di mode atur widget asli tetap
                tampil dengan kerangka atur (seret, sembunyikan, ketuk untuk ukuran). */}
            {editing && (
              <EditCanvas items={lay.shown} renderItem={renderItem} selected={selected}
                          onSelect={(id) => setSelId((cur) => (cur === id ? null : id))}
                          onHide={hideWidget}
                          onMove={(id, dir) => changeLayout((l) => moveWidget(l, id, dir, movable))}
                          onMoveTo={(id, to) => changeLayout((l) => moveTo(l, id, to, movable))} />
            )}

            {rows.map((row) => {
              const lead = row.items[0]
              const key = row.items.map((it) => (it.kind === 'stack' ? 'stack' : it.id)).join('+')
              const gap = 'mt-3'

              if (row.half) {
                return (
                  <div key={key} className={gap + ' grid grid-cols-2 gap-3 lg:gap-4'}>
                    {row.items.map((it) => (
                      <HoldToEdit key={it.kind === 'stack' ? 'stack:' + it.ids.join('+') : it.id}
                                  onEdit={() => setEditing(true)}
                                  className="flex min-w-0 [&>*]:!mt-0">
                        {renderItem(it)}
                      </HoldToEdit>
                    ))}
                  </div>
                )
              }

              return (
                <HoldToEdit key={key} onEdit={() => setEditing(true)} className={gap + ' [&>*]:!mt-0'}>
                  {renderItem(lead)}
                </HoldToEdit>
              )
            })}

            {!editing && <EditEntry onClick={() => setEditing(true)} />}
          </div>
        )}
      </div>
</div>
      {NAVDEBUG && <NavDebug />}
      {/* Mode atur: bilah aksi (atau panel widget terpilih) menggantikan dock dan tombol melayang. */}
      {editing && (
        <>
          {selected ? (
            <EditPanel id={selected} size={sizeOf(layout, selected)} pair={pairs[selected] ?? null}
                       canUp={shownIds.indexOf(selected) > 0} canDown={shownIds.indexOf(selected) < shownIds.length - 1}
                       onSize={(id, v) => changeLayout((l) => setSize(l, id, v))}
                       onMove={(id, dir) => changeLayout((l) => moveWidget(l, id, dir, movable))}
                       onHide={hideWidget} onClose={() => setSelId(null)}
                       goals={goals} tujuanId={layout.tujuanId}
                       onTujuan={(id) => changeLayout((l) => setTujuan(l, id))} />
          ) : (
            <EditActions hiddenCount={lay.hidden.length} onAdd={() => setAdding(true)} onDone={() => setEditing(false)} />
          )}
          {adding && (
            <AddSheet ids={lay.hidden} layout={layout} renderItem={renderItem}
                      onAdd={(id) => changeLayout((l) => toggleHidden(l, id))}
                      onSize={(id, v) => changeLayout((l) => setSize(l, id, v))}
                      onClose={() => setAdding(false)} />
          )}
        </>
      )}
      {!editing && <Dock tab={tab} onTab={changeTab} onAdd={openAdd} onQuick={openQuick}
            variant={navStyle === 'dock' ? 'dock' : 'classic'} items={navItems}
            hintReady={loaded && !panel}
            onVoice={voice.supported ? startVoice : undefined} onVoiceTap={openAsk} onVoiceRelease={releaseVoice}
            voiceDisabled={!loaded} voiceOn={pillUp || pill.mounted} />}

      {panel && loaded && (
        <DashboardPanels {...{
          OfflineNote, accName, kelompok, accounts, archived, avatar, balances,
          base, batch, bersamaDetail, budgetMap, budgetPrefill, cashflow,
          catIcon, catName, categoryPrefill, closing, confirmItem, confirmTitle,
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
          bulkDelete, bulkCategory, duplicateFromSearch,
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
