import { useLayoutEffect, useRef, useState } from 'react'
import AvaraWrappedModal from '../ringkasan/AvaraWrappedModal'
import { flushSync } from 'react-dom'
import { supabase } from '../../lib/data/supabase'
import { useToastFrom } from '../../lib/view/toast'
import { saveProfile } from '../../lib/data/offline'
import { clearLocalSettings } from '../../lib/data/reset'
import { sfxOn, setSfx, playSfx, sfxVolume, setSfxVolume } from '../../lib/view/sfx'
import { ttsOn, setTts, speak } from '../../lib/view/speak'
import { aiOn, setAi, shareOn, setShare } from '../../lib/view/avaraAi'
import { lessonStats, readLessons } from '../../lib/chat/voiceLearn'
import { readWords, wordCount } from '../../lib/chat/voiceWords'
import { readAliases } from '../../lib/chat/voiceAlias'
import { autoEnabled, setAuto as saveAuto } from '../../lib/data/backup'
import { btn, btn2, input, label, pillBtn } from '../../lib/view/ui'
import { isGuest, linkGoogle, guestErrorMessage } from '../../lib/auth/guest'
import PhotoCrop from '../ui/PhotoCrop'
import PhotoViewer from '../ui/PhotoViewer'
import { Section, Row, Switch, SliderRow } from '../ui/Controls'
import { CadanganSection, DriveList, ImportSection } from './BackupPages'
import NotifPage from './NotifPage'
import NotifSettings from './NotifSettings'
import { notifTersedia } from '../../lib/view/notifNative'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import { LogoMark } from '../ui/Logo'
import ColorPicker from '../ui/ColorPicker'
import Collapse from '../ui/Collapse'
import FontPanel from './FontPanel'
import ChoiceSheet from './ChoiceSheet'
import { BottomSheet } from '../wallet/WalletSheets'
import Modal from '../ui/Modal'
import { NavDockPreview, NavClassicPreview, GerakMatiPreview, GerakHalusPreview, GerakPenuhPreview } from './OptionPreviews'
import ThemeCards from './ThemeCards'
import { WidgetBersihPreview, WidgetIlustrasiPreview } from './WidgetStyleCards'
import { getAccent, setAccent, ACCENT_HEX, isHexAccent, accentInk, accentHex, previewAccent, applyTheme, getTheme, setTheme, getAmoled, setAmoled, getFont, setFont, preloadFont, withThemeTransition } from '../../lib/view/theme'
import { fontOf } from '../../lib/view/font'
import { FS_DEFAULT, FW_DEFAULT, getFontSize, getFontWeight, setFontSize, setFontWeight } from '../../lib/view/typo'
import { GERAK, getGerak, setGerak, effectiveGerak, gerakLabel } from '../../lib/view/gerak'
import { useNavStyle, setNavStyle, useDockGlass, setDockGlass, NAV_STYLES } from '../../lib/view/navStyle'
import { useWidgetStyle, setWidgetStyle, WIDGET_STYLES } from '../../lib/view/widgetStyle'
import LockSettings from '../auth/LockSettings'
import { afterBack, pushLayer, useLayerBack, useViewLayer } from '../../lib/view/history'
import { useEscape } from '../../lib/util/escape'
import DesktopSettings from './DesktopSettings'
import { MENU } from './menu'
import { useUpdateStatus } from '../../lib/view/pwa'
import { navTransition } from '../../lib/view/vt'
import OneHeader, { useIsDesktop } from '../layout/OneHeader'
import ScrollSeed from '../layout/ScrollSeed'
import ChangelogSheet from './ChangelogSheet'
import PrivasiPage from './PrivasiPage'
import GuidePage from '../guide/GuidePage'
import { readGuide, startGuide } from '../../lib/view/guide'
import VoiceMemory from './VoiceMemory'
import { useHeldPanel } from '../../lib/view/panel'
import { pasangWidget as mintaPasangWidget, widgetTersedia } from '../../lib/view/widgetAndroid'

/* Gambar pratinjau kartu lembar Navigasi dan Animasi, menurut kunci pilihannya. */
const NAV_PREVIEWS = { dock: NavDockPreview, classic: NavClassicPreview }
const WIDGET_PREVIEWS = { bersih: WidgetBersihPreview, ilustrasi: WidgetIlustrasiPreview }
const GERAK_PREVIEWS = { mati: GerakMatiPreview, halus: GerakHalusPreview, penuh: GerakPenuhPreview }

/* Widget layar utama Android yang bisa dipasang dari Preferensi → Antarmuka. */
const WIDGET_HOME = [
  { key: 'ringkasan', label: 'Ringkasan', desc: 'Total Kekayaan, sisa anggaran, tombol Catat & AI', ukuran: '4×2' },
  { key: 'kekayaan', label: 'Total Kekayaan', desc: 'Nilai bersih dan perubahan bulan ini', ukuran: '2×2' },
  { key: 'anggaran', label: 'Anggaran', desc: 'Cincin pemakaian, sisa anggaran, jatah harian', ukuran: '4×2' },
  { key: 'tujuan', label: 'Tujuan', desc: 'Progres tujuan tabungan terdekat', ukuran: '4×2' },
  { key: 'bulan', label: 'Bulan ini', desc: 'Pengeluaran bulan ini vs bulan lalu', ukuran: '2×2' },
  { key: 'cepat', label: 'Catat cepat', desc: 'Catat keluar, masuk, tanya AI, buka aplikasi', ukuran: '4×1' },
]

const ACCENTS = [['biru', 'Biru'], ['hijau', 'Hijau'], ['kuning', 'Kuning'], ['merah', 'Merah'], ['lilac', 'Lilac']]
/* 'oranye' sengaja tidak ada di daftar: 5 preset + roda warna = 6 chip × 36px
   (266px termasuk jarak), muat satu baris di layar ≥338px. */
const RAINBOW = 'conic-gradient(#FF4D4D, #FFD84D, #5BE07A, #4DD8E6, #4D7BFF, #D45BFF, #FF4D4D)'

/* Pilihan langsung di halaman (laptop), pengganti lembar bawah. */
function Choices({ label, options, value, onPick }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex gap-1 rounded-full bg-[var(--base)] p-1">
      {options.map((o) => (
        <button key={o.key} type="button" role="radio" aria-checked={value === o.key} onClick={() => onPick(o.key)}
                className={'min-h-9 cursor-pointer rounded-full px-3.5 text-[12.5px] font-bold '
                  + (value === o.key ? 'bg-white text-brand-600' : 'text-muted')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

const TITLES = {
  profile: 'Profil',
  prefs: 'Preferensi',
  avara: 'Avara AI',
  memori: 'Kebiasaan suara',
  data: 'Data & Cadangan',
  notifs: 'Notifikasi',
  notif: 'Catat dari notifikasi',
  drive: 'Pulihkan dari Drive',
  wipe: 'Hapus semua data',
  lock: 'Keamanan & Privasi',
  guide: 'Panduan',
  privasi: 'Kebijakan privasi',
}

/* Baris menu Kelola di halaman utama Pengaturan, dua kartu. Bentuknya
   [kunci panel Dashboard, ikon, warna kotak ikon (TINTS), judul]; ketukannya diserahkan ke
   `onOpen(kunci)` milik Dashboard, yang memegang urutan riwayat dan panelnya.
   Wallet memakai ikon `wallet`, bukan `sliders`, karena `sliders` sudah dipakai Preferensi.
   Tabungan (tujuan pribadi + tabungan bersama) satu baris; keduanya tinggal di halaman Rencana. */
const KELOLA = [
  [
    ['anggaran', 'chart', 'blue', 'Anggaran'],
    ['tujuan', 'av-piggy', 'green', 'Tabungan'],
  ],
  [
    ['kelola', 'av-wallet', 'slate', 'Wallet dan kategori'],
    ['hutang-piutang', 'av-loan', 'pink', 'Hutang & piutang'],
  ],
]

/* Laptop: halaman anak → kategori induknya. Halaman selain ini adalah kategori di panel kiri. */
const PARENT = { memori: 'avara', drive: 'data', wipe: 'data', privasi: 'lock' }

/* Nama sub-halaman sebelum digabung → halaman penggantinya. Entri riwayat peramban
   yang dipulihkan setelah pembaruan aplikasi bisa masih membawa nama lama. */
const PAGE_ALIAS = { look: 'prefs', font: 'prefs', bantuan: 'main', gajian: 'main', file: 'data', edit: 'profile' }

/* Panel Pengaturan: gabungan Profil dan menu Kelola, dibuka dari foto profil di bilah bawah
   (Dock) atau baris profil di Rail. Halaman utamanya (`main`) berisi kartu akun, menu Kelola
   keuangan, dan bagian Aplikasi; kartu akun membuka halaman `profile` (foto, nama, email,
   ringkasan, Keluar) dan seterusnya `edit` (ganti nama).

   Sub-halaman di dalam panel ini (profile, edit, prefs, data, wipe, lock, chat) memakai
   satu lapisan riwayat berkunci `profil`. Baris Kelola membuka PANEL lain milik Dashboard lewat
   `onOpen`, jadi komponen ini terlepas saat itu dan kembali di halaman utama.
   Lingkaran avatar di kartu akun bertanda `data-profil-avatar`: sasaran animasi foto di Modal. */
export default function Settings({ user, name, avatar, online, summary, onChanged, onDataChanged, onSignOut, onClose, onOpen, accounts = [], categories = [], rules, lastAccountId, closing, initialScroll = 0, initialPage = 'main', wrapped }) {
  const [page, setPage] = useState(() => (TITLES[initialPage] ? initialPage : 'main'))
  const [newName, setNewName] = useState(name)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [wipeText, setWipeText] = useState('')
  const [cropFile, setCropFile] = useState(null)
  const [photoOpen, setPhotoOpen] = useState(false)
  const [logOpen, setLogOpen] = useState(false)
  const [wrappedOpen, setWrappedOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const heldEdit = useHeldPanel(editOpen || null)
  /* `|| null`: useHeldPanel menganggap nilai non-null (termasuk `false`) sebagai "ada panel". */
  const heldLog = useHeldPanel(logOpen || null)
  const photoBtnRef = useRef(null)
  const [sound, setSound] = useState(sfxOn())
  const [volume, setVolume] = useState(sfxVolume)
  const heardVolume = useRef(volume)
  const [tts, setTtsState] = useState(ttsOn())
  const [ai, setAiState] = useState(aiOn())
  const [share, setShareState] = useState(shareOn())
  const readHabits = () => ({
    ...lessonStats(readLessons(user.id)),
    words: wordCount(readWords(user.id)),
    aliases: Object.keys(readAliases(user.id)).length,
  })
  const [habits, setHabits] = useState(readHabits)
  const [auto, setAutoState] = useState(() => autoEnabled(user.id))
  /* Pembaruan aplikasi: manual. Tidak ada pengecekan berkala — lihat lib/pwa.js. */
  const upStatus = useUpdateStatus()
  const upReady = upStatus === 'available'
  useToastFrom(error, setError)
  useToastFrom(msg, setMsg, 'success')

  /* Pasang salah satu widget layar utama lewat dialog sistem (Android 8+). Bila peluncur HP
     tidak mendukung, pengguna diarahkan menambahkannya dari layar utama. */
  const pasangWidget = async (jenis) => {
    const r = await mintaPasangWidget(jenis)
    if (!r) return setError('Widget beranda belum tersedia di APK ini.')
    if (!r.didukung || !r.diminta) return setError('Tambahkan dari layar utama: tekan lama, pilih Widget, lalu Avara.')
    setMsg('Ikuti petunjuk di layar untuk memasang widget.')
    setChoice(null)
  }

  const [accent, setAccentState] = useState(getAccent())
  const [mode, setModeState] = useState(getTheme)
  const [amoled, setAmoledState] = useState(getAmoled)
  const [font, setFontState] = useState(getFont)
  const [fontSize, setFontSizeState] = useState(getFontSize)
  const [fontWeight, setFontWeightState] = useState(getFontWeight)
  const [gerak, setGerakState] = useState(getGerak)
  /* Pilihan yang sedang tersimpan. `gerak` di atas hanyalah draf sampai tombol
     Terapkan ditekan; menyimpan saat itu juga akan membuat pilihan berlaku
     sebelum aplikasi dimuat ulang. */
  const [gerakAwal] = useState(getGerak)
  const navStyle = useNavStyle()
  const glass = useDockGlass()
  /* Di HP, untuk kedua gaya bilah: anggaran, tabungan, wallet, dan kategori sudah punya menu sendiri
     (Rencana, Kekayaan; hutang & piutang ada di tab Hutang di Kekayaan), jadi baris Kelola keuangan tidak perlu lagi
     di sini. Laptop memakai tata letak dua panel (DesktopSettings), tanpa baris ini. */
  const isDesktop = useIsDesktop()
  const kelolaOut = !isDesktop
  /* Lembar Font / Animasi / Navigasi / Gaya widget / Widget beranda:
     'font' | 'gerak' | 'nav' | 'widget' | 'widgets' | null. */
  const [choice, setChoice] = useState(null)
  const widgetStyle = useWidgetStyle()
  const heldChoice = useHeldPanel(choice)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [draft, setDraft] = useState(() => accentHex(getAccent()))
  const frame = useRef(0)
  const pending = useRef('')
  const custom = isHexAccent(accent)
  /* Aksen tersimpan yang sudah tidak ditawarkan (mis. 'oranye') tetap ditampilkan,
     di chip roda warna, supaya tidak ada keadaan "tidak ada yang terpilih". */
  const legacy = !custom && !ACCENTS.some(([k]) => k === accent)
  const shown = pickerOpen ? draft : accentHex(accent)

  const accentName = custom ? 'Kustom' : (ACCENTS.find(([k]) => k === accent)?.[1] ?? 'Biru')

  /* Sub-halaman didorong ke riwayat, jadi gestur/tombol back sistem menutupnya
     (bukan keluar aplikasi). `go` dipakai saat membuka, `goBack` saat menutup.

     Selama panel sedang ditutup (`closing`, animasi menyusut 300 ms) sub-halaman
     DIBEKUKAN. Penyebabnya bukan tombol di layar, melainkan popstate yang datang
     di jendela itu: Chrome memulihkan `history.state` setelah reload, dan entri
     lama bisa masih membawa `profil: 'lock'`. Tanpa penjagaan ini, isi panel yang
     sedang menyusut berganti sebentar ke sub-halaman itu (gejalanya: Keamanan
     berkelebat sepersekian detik sebelum panel dilepas).

     Posisi gulir layar utama disimpan saat masuk sub-halaman, lalu dipulihkan
     saat kembali — tanpa ini, back selalu mendarat di paling atas (judul besar). */
  const rootRef = useRef(null)
  const mainScroll = useRef(initialScroll)
  /* Pratinjau ukuran/ketebalan dipasang hanya di panel ini selagi digeser,
     supaya tiap langkah tidak menghitung ulang seluruh teks aplikasi. Nilai
     baru disimpan dan dipasang global saat jari/tombol dilepas. */
  const fsDraft = useRef(fontSize)
  const fwDraft = useRef(fontWeight)
  /* Cadangan bila `onCommit` tidak sempat terpanggil (mis. jari dilepas di luar
     kontrol): simpan juga setelah geseran berhenti sejenak. */
  const fsTimer = useRef(0)
  const fwTimer = useRef(0)
  const previewTypo = (prop, v, fallback) => {
    const el = rootRef.current
    if (!el) return
    if (v === fallback) el.style.removeProperty(prop)
    else el.style.setProperty(prop, prop === '--fs' ? String(v / 100) : String(v))
  }
  const changeFontSize = (v) => {
    fsDraft.current = v
    setFontSizeState(v)
    previewTypo('--fs', v, FS_DEFAULT)
    clearTimeout(fsTimer.current)
    fsTimer.current = setTimeout(commitFontSize, 350)
  }
  const commitFontSize = () => {
    clearTimeout(fsTimer.current)
    rootRef.current?.style.removeProperty('--fs')
    setFontSize(fsDraft.current)
  }
  const changeFontWeight = (v) => {
    fwDraft.current = v
    setFontWeightState(v)
    previewTypo('--fw', v, FW_DEFAULT)
    clearTimeout(fwTimer.current)
    fwTimer.current = setTimeout(commitFontWeight, 350)
  }
  const commitFontWeight = () => {
    clearTimeout(fwTimer.current)
    rootRef.current?.style.removeProperty('--fw')
    setFontWeight(fwDraft.current)
  }
  const scrollParentOf = (el) => {
    for (let p = el?.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY
      if (o === 'auto' || o === 'scroll') return p
    }
    return null
  }
  const saveMainScroll = () => {
    const sc = scrollParentOf(rootRef.current)
    if (sc) mainScroll.current = sc.scrollTop
  }
  const setScrollerY = (y) => {
    const sc = scrollParentOf(rootRef.current)
    if (!sc) return
    if (sc.scrollTop !== y) sc.scrollTop = y
  }

  /* Tunggu berkasnya siap dulu (lihat preloadFont) baru tukar, dengan transisi
     yang sama seperti mode/AMOLED. */
  const pickFont = async (k) => {
    if (k === font) return
    await preloadFont(k)
    withThemeTransition(() => flushSync(() => { setFontState(k); setFont(k) }))
  }
  const hasLayer = () => {
    const st = typeof history.state === 'object' ? history.state : null
    return !!st?.profil && st.profil !== 'main'
  }
  /* Laptop: pindah kategori tidak menambah riwayat (seperti Pengaturan Windows). Entri halaman
     anak yang masih terbuka dibuang dulu supaya tidak tersisa. */
  const select = (p) => {
    if (closing) return
    const pop = hasLayer()
    setPage(p)
    if (pop) history.back()
  }
  const go = (p) => {
    if (closing) return
    if (isDesktop && !PARENT[p]) { select(p); return }
    if (page === 'main') saveMainScroll()
    navTransition('push', () => { pushLayer(p, 'profil'); setPage(p) })
  }
  /* Guide: tur berjalan di atas layar aplikasi, jadi panel Pengaturan ditutup dulu. `afterBack` menunggu
     riwayat selesai mundur; GuideHost lalu menunggu animasi tutup panel sebelum tur dimulai. `back: 'guide'`
     membuat Guide dibuka lagi setelah tur selesai, jadi topik lain bisa langsung dilanjutkan. */
  const startFromGuide = (id) => {
    if (closing) return
    afterBack(() => startGuide(id, { back: 'guide' }))
    onClose()
  }
  const goBack = () => {
    if (closing) return
    const st = typeof history.state === 'object' ? history.state : null
    if (st?.profil && st.profil !== 'main') history.back()
    else if (page !== 'main') navTransition('back', () => setPage((isDesktop && PARENT[page]) || 'main'))
  }
  /* Menutup seluruh Pengaturan di laptop. Entri halaman anak dilepas dulu; tanpa itu Dashboard
     hanya mundur satu langkah dan meninggalkan entri panel. */
  const exit = () => {
    if (closing) return
    if (hasLayer()) { afterBack(onClose); history.back() } else onClose()
  }
  useLayerBack((st) => {
    if (closing) return
    const raw = st?.profil && st.profil !== 'main' ? st.profil : 'main'
    let next = PAGE_ALIAS[raw] ?? raw
    if (isDesktop && next === 'main') next = PARENT[page] ?? page
    /* Popstate untuk lapisan lain (mis. penampil foto) tidak mengubah halaman;
       jangan memulai geseran penuh yang tidak ada isinya. */
    if (next === page) return
    /* Popstate yang menutup PANEL (state baru tidak lagi membawa `panel`)
       ditangani Dashboard; jangan animasikan snapshot yang sedang menyusut. */
    if (!st?.panel) { setPage(next); return }
    navTransition('back', () => setPage(next))
  })
  /* Gulir scroller panel:
     - sub-halaman selalu mulai dari 0 → header besar (bukan mewarisi mini dari main)
     - kembali ke main: posisi tersimpan dipulihkan oleh `ScrollSeed` SEBELUM OneHeader
       terpasang, jadi header langsung kecil (tanpa animasi) dan isi tetap di posisinya, termasuk
       saat tersimpan di ujung bawah. Dulu dipulihkan di sini (setelah OneHeader terpasang di
       gulir 0): header besar menutup dengan animasi `keep`, dan isi bergeser naik sebesar
       selisih tinggi header besar dan kecil. */
  useLayoutEffect(() => {
    if (page !== 'main') setScrollerY(0)
  }, [page])
  /* Escape di halaman anak (laptop) menutup Pengaturan dengan riwayat yang bersih. Lembar dan
     penampil foto yang terbuka tetap ditutup lebih dulu oleh Escape mereka sendiri. */
  useEscape(exit, {
    active: isDesktop && !closing && !!PARENT[page] && !logOpen && !photoOpen && !choice && !cropFile,
    priority: 1,
  })
  /* Penampil foto: lapisan riwayatnya sendiri, jadi tombol back perangkat
     menutup foto dulu (bukan panel Profil). Menutup dari tombol kita cukup
     setPhotoOpen(false); entri riwayat dikonsumsi oleh hook. */
  useViewLayer(photoOpen, () => setPhotoOpen(false), 'photo')
  /* Catatan perubahan: lembar bawah dengan lapisan riwayat sendiri, jadi back perangkat
     menutup lembarnya dulu; `useHeldPanel` menahannya ter-mount selama animasi turun. */
  useViewLayer(logOpen, () => setLogOpen(false), 'changelog')
  useViewLayer(!!choice, () => setChoice(null), 'choice')

  /* Nilai cadangan dibaca saat render layar utama; sub-halaman yang mengubah cadangan
     akan me-remount layar ini, jadi angkanya selalu segar tanpa effect. */


  const stopPreview = () => { if (frame.current) cancelAnimationFrame(frame.current); frame.current = 0 }
  const openPicker = () => { setDraft(accentHex(accent)); setPickerOpen(true) }
  const closePicker = () => { stopPreview(); setPickerOpen(false); applyTheme() }
  const applyDraft = () => { stopPreview(); setAccent(draft); setAccentState(draft); setPickerOpen(false) }
  /* Pratinjau maksimal satu kali per frame */
  const changeDraft = (hex) => {
    setDraft(hex)
    pending.current = hex
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      previewAccent(pending.current)
    })
  }

  const saveName = async () => {
    const n = newName.trim()
    if (!n) return setError('Nama tidak boleh kosong')
    if (n.length > 60) return setError('Nama maksimal 60 karakter')
    setBusy('name')
    const { error } = await supabase.from('profiles').update({ full_name: n }).eq('id', user.id)
    setBusy('')
    if (error) return setError(error.message)
    saveProfile(user.id, { full_name: n })
    setMsg('Nama diperbarui.')
    onChanged()
    setEditOpen(false)
  }

  const pickPhoto = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) return setError('Pilih berkas gambar.')
    setCropFile(file)
  }

  const uploadPhoto = async (blob) => {
    setCropFile(null)
    setBusy('photo')
    try {
      const path = `${user.id}/avatar.jpg`
      const up = await supabase.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg' })
      if (up.error) throw up.error
      const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl + `?v=${Date.now()}`
      const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id)
      if (error) throw error
      saveProfile(user.id, { avatar_url: url })
      setMsg('Foto diperbarui.')
      onChanged()
    } catch (err) {
      setError(err.message || 'Gagal mengunggah foto')
    }
    setBusy('')
  }

  const wipe = async () => {
    setBusy('wipe')
    const { error } = await supabase.rpc('wipe_my_data', { p_all: true })
    if (error) {
      setBusy('')
      return setError(error.message)
    }
    /* Preferensi kategori bawaan (sembunyi/ikon) juga dibersihkan; abaikan hasilnya bila tabelnya belum ada. */
    await supabase.from('category_prefs').delete().not('category_id', 'is', null)
    await supabase.from('category_rules').delete().not('id', 'is', null)
    await supabase.from('category_groups').delete().not('id', 'is', null)
    /* Data akun sudah bersih; kembalikan juga pengaturan di perangkat ini ke
       bawaan, lalu muat ulang supaya tema, huruf, tata letak, dan sakelar lain
       langsung memakai nilai awal. Identitas akun dan cadangan Drive tetap. */
    await clearLocalSettings(user.id)
    /* Halaman dimuat ulang, jadi konfirmasinya dititipkan dan ditampilkan sesudahnya (main.jsx). */
    try { sessionStorage.setItem('avara:toast-sesudah-muat', 'Semua data dihapus') } catch { /* penyimpanan dibatasi */ }
    window.location.reload()
  }

  if (cropFile) return <PhotoCrop file={cropFile} onCancel={() => setCropFile(null)} onDone={uploadPhoto} />

  /* Lingkaran avatar. `shared` menandainya sebagai sasaran animasi Modal (foto ikut bergerak dari
     lingkaran Dock/Rail ke sini); hanya SATU elemen yang boleh bertanda ini di satu waktu. */
  const avatarBox = (size, shared = false) => (
    <span {...(shared ? { 'data-profil-avatar': '' } : {})}
          className={size + ' grid shrink-0 place-items-center overflow-hidden rounded-full bg-brand-100 font-extrabold text-brand-600'}>
      {avatar
        ? <img src={avatar} alt="" referrerPolicy="no-referrer" decoding="async" draggable={false} className="h-full w-full rounded-full object-cover" />
        : name?.[0]?.toUpperCase()}
    </span>
  )
  const photoOff = !online || !!busy
  /* Nilai di kanan baris Profil: dipotong dengan elipsis supaya nama/email panjang tidak mendorong judul. */
  const clip = (text) => <span className="block max-w-[15rem] truncate">{text}</span>

  const nums = (n) => Number(n).toLocaleString('id-ID')
  /* Laptop tidak punya halaman menu: `main` langsung menampilkan Preferensi di panel kanan. */
  const view = isDesktop && page === 'main' ? 'prefs' : page

  const guestCard = isGuest(user) && (
            <section className="mt-4 rounded-card border border-line bg-white p-4 xl:[column-span:all]">
              <div className="flex items-start gap-3">
                <IconTile icon="alert" tint="amber" size={42} />
                <div className="min-w-0 flex-1">
                  <h2 className="m-0 text-[15px] font-extrabold">Kamu masuk sebagai tamu</h2>
                  <p className="mb-0 mt-1 text-[12.5px] leading-relaxed text-muted">
                    Data tamu hanya tersimpan di HP ini dan hilang kalau kamu keluar. Tautkan akun Google supaya aman dan bisa dibuka di perangkat lain.
                  </p>
                </div>
              </div>
              <button type="button" className={pillBtn + ' mt-4 w-full'} disabled={!online || !!busy}
                      onClick={async () => {
                        setBusy('link')
                        try { await linkGoogle() } catch (e) { setError(guestErrorMessage(e)); setBusy('') }
                      }}>
                {busy === 'link' ? 'Membuka Google...' : 'Tautkan akun Google'}
              </button>
              {!online && <p className="mb-0 mt-2 text-[12px] text-muted">Menautkan akun butuh internet.</p>}
            </section>
          )

  /* Isi halaman yang sama dipakai HP (satu kolom) dan laptop (panel kanan). */
  const content = (
    <>
      {view === 'main' && (
        <>
          {/* Bukan `Section`: kartunya TIDAK boleh `overflow-hidden`. Saat panel membuka, foto bergerak
              dari Dock (bawah) ke sini dan melintasi kartu-kartu di bawahnya; overflow-hidden akan
              memotongnya di tepi kartu, tampak seperti lewat di belakang "Kelola keuangan". */}
          <div className="mt-5 rounded-card border border-line bg-white">
            {/* Seluruh kartu akun membuka halaman Profil. */}
            <button type="button" onClick={() => go('profile')} aria-label={`Profil, ${name}`}
                    className="flex w-full cursor-pointer items-center gap-3.5 rounded-card p-4 text-left">
              {avatarBox('h-14 w-14 text-[22px]', true)}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[18px] font-extrabold leading-tight tracking-tight">{name}</span>
                <span className="block truncate text-[13px] text-muted">{user.email || 'Akun tamu'}</span>
              </span>
              <Icon name="chevron-right" size={16} className="shrink-0 text-muted opacity-70" />
            </button>
          </div>

          {guestCard}

          {/* Di bawah foto profil, di atas Kelola: pintu masuk pengaturan Avara AI
              (sebelumnya tersembunyi di Preferensi). Ikon sama dengan tombol AI di beranda.
              Tanpa status/deskripsi di kanan — hanya judul, seperti baris menu lain. */}
          {!kelolaOut && (
            <>
              <Section label="Kelola keuangan">
                {KELOLA[0].map(([key, icon, tint, title]) => (
                  <Row key={key} icon={icon} tint={tint} title={title} onClick={() => { if (!closing) { saveMainScroll(); onOpen(key, mainScroll.current) } }} />
                ))}
              </Section>
              <Section>
                {KELOLA[1].map(([key, icon, tint, title]) => (
                  <Row key={key} icon={icon} tint={tint} title={title} onClick={() => { if (!closing) { saveMainScroll(); onOpen(key, mainScroll.current) } }} />
                ))}
              </Section>
            </>
          )}

          <Section label="Asisten">
            <Row icon={<LogoMark size={20} className="avara-mark-mono" />} tint="blue" title="Avara AI" onClick={() => go('avara')} />
            {notifTersedia() && (
              <Row icon="av-receipt" tint="amber" title="Catat otomatis" onClick={() => go('notif')} />
            )}
          </Section>

          <Section label="Aplikasi">
            <Row {...MENU.prefs} onClick={() => go('prefs')} />
            <Row {...MENU.data} onClick={() => go('data')} />
            <Row {...MENU.lock} onClick={() => go('lock')} />
            {notifTersedia() && (
              <Row {...MENU.notifs} onClick={() => go('notifs')} />
            )}
          </Section>

          <Section label="Lainnya">
            <Row {...MENU.guide}
                 badge={readGuide(user.id).opened ? null : <span className="shrink-0 rounded-full bg-brand-100 px-2 py-[3px] text-[10px] font-bold text-brand-600">Baru</span>}
                 onClick={() => go('guide')} />
            {/* Pembaruan dan catatan perubahan satu pintu: lembarnya memuat status pembaruan di atas catatan. */}
            <Row icon={MENU.updates.icon} tint={MENU.updates.tint} title={upReady ? 'Pembaruan tersedia' : 'Pembaruan'}
                 value={`v${__APP_VERSION__}`}
                 badge={upReady
                   ? <span className="shrink-0 rounded-full bg-[#E3F4EC] px-2 py-[3px] text-[10px] font-bold text-pos">Siap</span>
                   : null}
                 onClick={() => setLogOpen(true)} />
          </Section>
        </>
      )}

      {view === 'profile' && (
        <>
          <div className="mt-3 flex items-center gap-4 rounded-card border border-line bg-white p-4">
            <div className="relative shrink-0">
              {avatar ? (
                <button type="button" ref={photoBtnRef} onClick={() => setPhotoOpen(true)} aria-label="Perbesar foto"
                        className="block cursor-pointer rounded-full">
                  {avatarBox('h-[76px] w-[76px] text-[30px]')}
                </button>
              ) : avatarBox('h-[76px] w-[76px] text-[30px]')}
              <label aria-label="Ganti foto"
                     className={'absolute -bottom-1 -right-1 grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-brand-500 text-white ring-[3px] ring-[var(--base)] ' + (photoOff ? 'opacity-50' : '')}>
                <Icon name="camera" size={15} ui />
                <input type="file" accept="image/*" className="hidden" disabled={photoOff} onChange={pickPhoto} />
              </label>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span className="truncate text-[19px] font-extrabold tracking-tight">{name}</span>
                <button type="button" aria-label="Ubah nama" onClick={() => { setNewName(name); setEditOpen(true) }}
                        className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center text-brand-600">
                  <Icon name="av-pencil" size={17} />
                </button>
              </div>
              <span className="block truncate text-[13px] text-muted">{busy === 'photo' ? 'Mengunggah foto...' : user.email || 'Akun tamu'}</span>
            </div>
          </div>
          {!online && <p className="mb-0 mt-2 px-2 text-[12px] text-muted">Mengubah nama dan foto butuh internet.</p>}

          {!isDesktop && guestCard}

          {summary && (
            <div className="mt-3 grid grid-flow-col auto-cols-fr rounded-card border border-line bg-white py-3.5 text-center">
              {[['Transaksi', nums(summary.txs)], ['Wallet', nums(summary.wallets)], ...(summary.since ? [['Sejak', summary.since]] : [])].map(([label, value]) => (
                <div key={label} className="min-w-0 px-1">
                  <div className="truncate text-[18px] font-extrabold">{value}</div>
                  <div className="text-[12px] text-muted">{label}</div>
                </div>
              ))}
            </div>
          )}

          {/* Kilas balik setahun: dipindah dari Ringkasan ke Profil. */}
          {wrapped && (
            <>
              <button type="button" onClick={() => setWrappedOpen(true)}
                      className="mt-3 flex w-full cursor-pointer items-center justify-between rounded-[24px] px-4 py-3 text-left"
                      style={{ background: 'linear-gradient(135deg, #5e1b8a 0%, #e04e79 100%)', color: '#fff' }}>
                <span>
                  <span className="block text-[15px] font-bold">Avara Wrapped {new Date().getFullYear()}</span>
                  <span className="block text-[12px] opacity-90">Lihat kilas balik keuanganmu tahun ini</span>
                </span>
                <span aria-hidden="true" className="text-[18px]">→</span>
              </button>
              <AvaraWrappedModal open={wrappedOpen} onClose={() => setWrappedOpen(false)} {...wrapped} />
            </>
          )}

          {!isDesktop && (
            <Section>
              {!isGuest(user) && <Row {...MENU.data} onClick={() => go('data')} />}
              <Row {...MENU.lock} onClick={() => go('lock')} />
            </Section>
          )}

          <Section>
            <Row center danger title="Keluar" onClick={onSignOut} />
          </Section>
        </>
      )}

      {view === 'avara' && (
        <>
          {isDesktop && !isDesktop && notifTersedia() && (
            <Section>
              <Row icon="bell" tint="amber" title="Catat dari notifikasi" onClick={() => go('notif')} />
            </Section>
          )}
          <Section>
            <Row icon={<LogoMark size={20} className="avara-mark-mono" />} tint="blue" title="Avara AI"
                 desc="Merapikan ucapan/ketikan dan membaca struk lebih akurat. Foto dikirim saat scan; kalau mati, struk dibaca di HP."
                 trailing={<Switch checked={ai} label="Avara AI"
                                   onChange={(v) => { setAiState(v); setAi(v) }} />} />
            <Row icon="av-headphones" tint="blue" title="Suara AI"
                 trailing={<Switch checked={tts} label="Suara AI"
                                   onChange={(v) => { setTtsState(v); setTts(v); if (v) speak('Suara AI aktif') }} />} />
          </Section>

          <Section label="Memori">
            {/* Isi memorinya (kalimat, kata, koreksi nama) dibuka di halaman `memori`, bisa dilupakan satu per satu. */}
            <Row icon="mic" tint="teal" title="Kebiasaan suara"
                 value={habits.patterns || habits.words || habits.aliases ? `${habits.patterns} kalimat · ${habits.words} kata` : 'Belum ada'}
                 onClick={() => go('memori')} />
            <Row icon="users" tint="green" title="Bagikan kosakata anonim"
                 trailing={<Switch checked={share} label="Bagikan kosakata anonim"
                                   onChange={(v) => { setShareState(v); setShare(v) }} />} />
          </Section>
        </>
      )}

      {view === 'memori' && (
        <VoiceMemory user={user} accounts={accounts} categories={categories}
                     onChange={() => setHabits(readHabits())} notify={setMsg} />
      )}

      {view === 'prefs' && (
        <>
          <Section label="Tampilan">
            <ThemeCards mode={mode}
                        onChange={(k) => withThemeTransition(() => flushSync(() => { setModeState(k); setTheme(k) }))} />
            {/* Selalu tampil supaya tata letak tidak bergeser; hanya bisa dipakai saat mode gelap. */}
            <Row icon="moon" tint="slate" title="Hitam AMOLED"
                 disabled={mode === 'light'}
                 trailing={<Switch checked={amoled} label="Hitam AMOLED" disabled={mode === 'light'}
                                   onChange={(v) => withThemeTransition(() => flushSync(() => { setAmoledState(v); setAmoled(v) }))} />} />
          </Section>

          <Section label="Warna">
            <div className="px-4 py-3">
              <div className="mb-3 flex items-center gap-3">
                <IconTile icon="av-palette" tint="blue" size={34} />
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">Warna aksen</span>
                <span className="shrink-0 text-[13px] text-muted">{accentName}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex flex-1 justify-between" role="radiogroup" aria-label="Warna aksen">
                  {ACCENTS.map(([k, t]) => (
                    <button key={k} type="button" role="radio" aria-checked={accent === k} aria-label={t} title={t}
                            onClick={() => { setAccent(k); setAccentState(k); setPickerOpen(false) }}
                            style={{ backgroundColor: ACCENT_HEX[k], color: k === 'kuning' ? '#2B2100' : '#fff' }}
                            className={'grid h-9 w-9 cursor-pointer place-items-center rounded-full transition-transform '
                              + (accent === k ? 'scale-110 ring-2 ring-white' : '')}>
                      {accent === k && <Icon name="check" size={16} />}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => (pickerOpen ? closePicker() : openPicker())}
                        aria-label="Warna aksen kustom" aria-expanded={pickerOpen} title="Warna kustom"
                        className={'relative grid h-9 w-9 cursor-pointer place-items-center rounded-full transition-transform '
                          + (pickerOpen || custom || legacy ? 'scale-110' : '')}>
                  <span aria-hidden="true" style={{ background: pickerOpen ? draft : custom || legacy ? shown : RAINBOW }}
                        className={'pointer-events-none absolute inset-0 rounded-full ' + (pickerOpen || custom || legacy ? 'ring-2 ring-white' : 'ring-1 ring-line')} />
                  {(pickerOpen || custom || legacy) && (
                    <span className="relative" style={{ color: accentInk(shown) }}>
                      <Icon name="check" size={16} />
                    </span>
                  )}
                </button>
              </div>
              <Collapse open={pickerOpen}>
                <div className="mt-3 rounded-2xl border border-line bg-white p-3">
                  <ColorPicker value={draft} onChange={changeDraft} />
                  <div className="mt-3 flex gap-2">
                    <button type="button" className={btn2 + ' flex-1'} onClick={closePicker}>Batal</button>
                    <button type="button" className={btn + ' flex-1'} onClick={applyDraft}>Pakai</button>
                  </div>
                </div>
              </Collapse>
            </div>
          </Section>

          <Section label="Teks">
            {isDesktop ? (
              <FontPanel font={font} onPickFont={pickFont} fontSize={fontSize} fontWeight={fontWeight}
                         onSize={changeFontSize} onSizeCommit={commitFontSize}
                         onWeight={changeFontWeight} onWeightCommit={commitFontWeight} />
            ) : (
              <Row icon="font" tint="slate" title="Font" value={fontOf(font).label} onClick={() => setChoice('font')} />
            )}
          </Section>

          <Section label="Antarmuka">
            {/* Animasi: baris yang membuka lembar pilihan. Nilainya baru disimpan saat
                Terapkan ditekan, lalu halaman dimuat ulang supaya seluruh animasi
                (CSS, Motion, grafik) lahir dengan level baru — tidak ada sisa
                animasi yang sedang berjalan. */}
            {isDesktop ? (
              <>
                <Row icon="av-bolt" tint="purple" title="Animasi" stack
                     desc={gerak === gerakAwal ? 'Aplikasi dimuat ulang saat diterapkan' : 'Belum diterapkan'}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Choices label="Animasi" options={GERAK} value={gerak} onPick={setGerakState} />
                    {gerak !== gerakAwal && (
                      <button type="button" className={pillBtn} onClick={() => { setGerak(gerak); window.location.reload() }}>Terapkan</button>
                    )}
                  </div>
                </Row>
                <Row icon="widget" tint="green" title="Gaya widget" stack>
                  <Choices label="Gaya widget" options={WIDGET_STYLES} value={widgetStyle} onPick={setWidgetStyle} />
                </Row>
              </>
            ) : (
              <>
                <Row icon="widget" tint="green" title="Gaya widget" value={WIDGET_STYLES.find((w) => w.key === widgetStyle)?.label}
                     onClick={() => setChoice('widget')} />
                <Row icon="av-bolt" tint="purple" title="Animasi" value={gerakLabel(gerakAwal)}
                     onClick={() => { setGerakState(gerakAwal); setChoice('gerak') }} />
                <Row icon="av-nav" tint="blue" title="Navigasi" value={navStyle === 'dock' ? 'Dock' : 'Klasik'}
                     onClick={() => setChoice('nav')} />
              </>
            )}
            {widgetTersedia() && (
              <Row icon="av-phone" tint="blue" title="Widget beranda" value="6 pilihan"
                   desc="Enam widget cantik untuk layar utama"
                   onClick={() => setChoice('widgets')} />
            )}
            <Row icon="bell" tint="pink" title="Suara sistem"
                 trailing={<Switch checked={sound} label="Suara sistem"
                                   onChange={(v) => { setSound(v); setSfx(v); if (v) playSfx('success') }} />} />
            {sound && (
              <SliderRow title="Volume suara" value={`${volume}%`} current={volume} min={10} max={100} step={5}
                         minLabel={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mx-auto"><path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 010 6M19 6a8 8 0 010 12" /></svg>}
                         onChange={(v) => { setVolume(v); setSfxVolume(v) }}
                         onCommit={() => {
                           /* Contoh bunyi sekali per perubahan: onCommit juga terpanggil saat fokus lepas. */
                           if (heardVolume.current === sfxVolume()) return
                           heardVolume.current = sfxVolume()
                           playSfx('success')
                         }} />
            )}
          </Section>

        </>
      )}

      {view === 'data' && (
        <>
          {/* Impor transaksi membuka panel milik Dashboard (kembali ke menu Pengaturan).
              Cadangan dan pemulihan memilih tujuan/sumbernya lewat lembar; daftar cadangan
              Drive baru dimuat setelah halamannya dibuka. */}
          <CadanganSection user={user} online={online} onOpenDrive={() => go('drive')} onRestored={onDataChanged}
                           auto={auto} onAuto={(v) => { setAutoState(v); saveAuto(user.id, v) }} />
          <ImportSection disabled={!!busy}
                         onImportCsv={() => { if (!closing) onOpen('impor', mainScroll.current, 'data') }} />
          <Section>
            <Row danger icon="trash" title="Hapus semua data" onClick={() => go('wipe')} />
          </Section>
        </>
      )}
      {view === 'drive' && <DriveList user={user} online={online} onRestored={onDataChanged} />}
      {view === 'notifs' && <NotifSettings userId={user?.id} />}
      {view === 'notif' && (
        <NotifPage accounts={accounts} categories={categories} rules={rules} lastAccountId={lastAccountId} userId={user?.id} closing={closing}
                   onCatat={(prefill) => onOpen('catat-notif', mainScroll.current, 'notif', prefill)} />
      )}
      {view === 'lock' && (
        <>
          <LockSettings user={user} />
          <Section label="Privasi">
            <Row icon="file" tint="slate" title="Kebijakan privasi" onClick={() => go('privasi')} />
          </Section>
        </>
      )}
      {view === 'guide' && <GuidePage user={user} onStart={startFromGuide} />}
      {view === 'privasi' && <PrivasiPage />}

      {view === 'wipe' && (
        <div className="mt-2 rounded-card border border-line bg-white p-4">
          <div className="flex items-start gap-3">
            <IconTile icon="alert" tint="red" size={38} />
            <p className="m-0 text-[12px] leading-relaxed text-muted">
              Ini menghapus semua data keuanganmu: transaksi, wallet buatanmu, investasi, anggaran,
              jadwal berulang, tujuan tabungan, hutang/piutang, tabungan bersama yang kamu buat,
              kategori buatanmu, riwayat kekayaan, dan catatan suara. Pengaturan di HP ini juga
              kembali ke bawaan. Akun Google dan cadangan di Drive tetap aman. Sebaiknya cadangkan dulu.
            </p>
          </div>
          <label className={label}>Ketik HAPUS untuk melanjutkan</label>
          <input className={input} value={wipeText} onChange={(e) => setWipeText(e.target.value)} />
          <button className="mt-3 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-neg px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={wipeText !== 'HAPUS' || !!busy || !online} onClick={wipe}>
            <Icon name="trash" size={18} />{busy === 'wipe' ? 'Menghapus...' : 'Hapus sekarang'}
          </button>
          {!online && <p className="mb-0 mt-2 text-[11.5px] text-muted">Menghapus data butuh internet.</p>}
        </div>
      )}

      {heldLog.mounted && <ChangelogSheet withUpdate closing={heldLog.closing} onClose={() => setLogOpen(false)} />}
      {heldChoice.mounted && heldChoice.data === 'font' && (
        <BottomSheet label="Font" closing={heldChoice.closing} onClose={() => setChoice(null)}>
          <h2 className="m-0 mb-1 text-center text-[18px] font-bold tracking-tight">Font</h2>
          <div className="-mx-4">
            <FontPanel grid font={font} onPickFont={pickFont} fontSize={fontSize} fontWeight={fontWeight}
                       onSize={changeFontSize} onSizeCommit={commitFontSize}
                       onWeight={changeFontWeight} onWeightCommit={commitFontWeight} />
          </div>
          <button type="button" className={btn + ' mt-3 w-full'} onClick={() => setChoice(null)}>Selesai</button>
        </BottomSheet>
      )}
      {heldChoice.mounted && heldChoice.data === 'gerak' && (
        <ChoiceSheet title="Animasi" closing={heldChoice.closing} options={GERAK} value={gerak}
                     cards={{ previews: GERAK_PREVIEWS, cols: 3, descIn: 'below' }}
                     onPick={setGerakState} onClose={() => setChoice(null)}
                     note={effectiveGerak(gerak) !== gerak
                       ? 'Perangkat meminta gerak dikurangi, jadi animasi dibatasi ke Halus.'
                       : 'Aplikasi akan dimuat ulang setelah diterapkan.'}
                     action={{ label: 'Terapkan', disabled: gerak === gerakAwal, onClick: () => { setGerak(gerak); window.location.reload() } }} />
      )}
      {heldChoice.mounted && heldChoice.data === 'widget' && (
        <ChoiceSheet title="Gaya widget" icon="widget" closing={heldChoice.closing} options={WIDGET_STYLES} value={widgetStyle}
                     cards={{ previews: WIDGET_PREVIEWS }}
                     onPick={setWidgetStyle} onClose={() => setChoice(null)}
                     action={{ label: 'Selesai', onClick: () => setChoice(null) }} />
      )}
      {heldChoice.mounted && heldChoice.data === 'widgets' && (
        <BottomSheet label="Widget beranda" closing={heldChoice.closing} onClose={() => setChoice(null)}>
          <h2 className="m-0 text-center text-[18px] font-bold tracking-tight">Widget beranda</h2>
          <p className="m-0 mt-1 mb-3 text-center text-[12px] leading-relaxed text-muted">
            Pilih satu, lalu ikuti petunjuk layar untuk memasangnya.
          </p>
          <div className="overflow-hidden rounded-card border border-line bg-[var(--inset)]">
            {WIDGET_HOME.map((w) => (
              <Row key={w.key} icon="widget" tint="blue" title={w.label}
                   desc={`${w.desc} · ${w.ukuran}`} value="Pasang"
                   onClick={() => pasangWidget(w.key)} />
            ))}
          </div>
          <button type="button" className={btn + ' mt-3 w-full'} onClick={() => setChoice(null)}>Selesai</button>
        </BottomSheet>
      )}
      {heldChoice.mounted && heldChoice.data === 'nav' && (
        <ChoiceSheet title="Navigasi" icon="av-nav" closing={heldChoice.closing} value={navStyle}
                     options={NAV_STYLES} cards={{ previews: NAV_PREVIEWS }}
                     onPick={setNavStyle} onClose={() => setChoice(null)}
                     action={{ label: 'Selesai', onClick: () => setChoice(null) }}>
          {/* Kaca beku hanya ada di kapsul Dock, jadi barisnya muncul bila Navigasi = Dock. */}
          {navStyle === 'dock' && (
            <div className="mt-3 overflow-hidden rounded-card border border-line bg-[var(--inset)]">
              <Row title="Dock kaca" trailing={<Switch checked={glass} label="Dock kaca" onChange={(v) => setDockGlass(v)} />} />
            </div>
          )}
        </ChoiceSheet>
      )}

      {heldEdit.mounted && (
        <Modal closing={heldEdit.closing} label="Ubah nama" onClose={() => setEditOpen(false)}>
          <label htmlFor="display-name" className="block text-[17px] font-extrabold">Ubah nama</label>
          <input id="display-name" maxLength={60} autoComplete="name" value={newName} onChange={(e) => setNewName(e.target.value)}
                 className="mt-3 min-h-13 w-full rounded-card border border-line bg-[var(--inset)] px-4 text-[16px] outline-none focus:border-brand-500" />
          <button type="button" className={btn + ' mt-4 w-full'} disabled={!online || !!busy || !newName.trim() || newName.trim() === name} onClick={saveName}>
            {busy === 'name' ? 'Menyimpan...' : 'Simpan nama'}
          </button>
        </Modal>
      )}

      {avatar && (
        <PhotoViewer open={photoOpen} avatar={avatar} fromRef={photoBtnRef} onClose={() => setPhotoOpen(false)} />
      )}
    </>
  )

  if (isDesktop) {
    const parent = PARENT[view]
    return (
      <DesktopSettings rootRef={rootRef} active={parent || view} title={TITLES[view]} onSelect={select}
                       onExit={exit} onBack={parent ? goBack : null}
                       name={name} email={user.email || 'Akun tamu'} avatar={avatarBox('h-12 w-12 text-[19px]', true)}
                       updateReady={upReady} onUpdates={() => setLogOpen(true)} notif={notifTersedia()}
                       columns={view === 'prefs'}>
        <ScrollSeed key={view} y={0} />
        {(view === 'prefs' || view === 'profile') && guestCard}
        {content}
      </DesktopSettings>
    )
  }

  return (
    <div ref={rootRef} data-flat="" className="mx-auto w-full max-w-md px-3 pb-[max(1.75rem,env(safe-area-inset-bottom))]">
      {/* Halaman utama: tombol tutup (X) di kiri; sub-halaman: panah kembali. */}
      <ScrollSeed key={page} y={page === 'main' ? mainScroll.current : 0} />
      <OneHeader key={page} title={page === 'main' ? 'Pengaturan' : TITLES[page]}
                 onBack={page === 'main' ? onClose : goBack}
                 backIcon={page === 'main' ? 'x' : 'chevron-left'}
                 backLabel={page === 'main' ? 'Tutup' : 'Kembali'} />

      {content}
    </div>
  )
}
