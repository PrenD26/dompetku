import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { supabase } from '../../lib/data/supabase'
import { useToastFrom } from '../../lib/view/toast'
import { saveProfile } from '../../lib/data/offline'
import { sfxOn, setSfx, playSfx } from '../../lib/view/sfx'
import { ttsOn, setTts, speak } from '../../lib/view/speak'
import { aiOn, setAi, shareOn, setShare } from '../../lib/view/avaraAi'
import { forgetLessons, lessonStats, readLessons } from '../../lib/chat/voiceLearn'
import { forgetWords, readWords, wordCount } from '../../lib/chat/voiceWords'
import { autoEnabled, setAuto as saveAuto } from '../../lib/data/backup'
import { btn, btn2, input, label, pillBtn, pillBtn2 } from '../../lib/view/ui'
import { isGuest, linkGoogle, guestErrorMessage } from '../../lib/auth/guest'
import PhotoCrop from '../ui/PhotoCrop'
import PhotoViewer from '../ui/PhotoViewer'
import SegTabs from '../ui/SegTabs'
import { Section, Row, SliderRow, Switch } from '../ui/Controls'
import { DriveBackup, FileBackup } from './BackupPages'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'
import ColorPicker from '../ui/ColorPicker'
import FontSheet from './FontSheet'
import PaydayField from '../ui/PaydayField'
import ThemeCards from './ThemeCards'
import { getAccent, setAccent, ACCENT_HEX, isHexAccent, accentInk, accentHex, previewAccent, applyTheme, getTheme, setTheme, getAmoled, setAmoled, getFont, setFont, preloadFont, withThemeTransition } from '../../lib/view/theme'
import { fontOf } from '../../lib/view/font'
import { FS_MIN, FS_MAX, FS_STEP, FS_DEFAULT, FW_MIN, FW_MAX, FW_STEP, FW_DEFAULT, getFontSize, getFontWeight, setFontSize, setFontWeight, fontSizeLabel, fontWeightLabel } from '../../lib/view/typo'
import { lockInfo } from '../../lib/auth/lock'
import LockSettings from '../auth/LockSettings'
import { pushLayer, useLayerBack, useViewLayer } from '../../lib/view/history'
import { checkForUpdate, requestUpdateModal, useUpdateStatus } from '../../lib/view/pwa'
import ChatLink from './ChatLink'
import { telegramEnabled } from '../../lib/chat/chatLink'
import { navTransition } from '../../lib/view/vt'
import OneHeader from '../layout/OneHeader'
import ScrollSeed from '../layout/ScrollSeed'
import ChangelogSheet from './ChangelogSheet'
import { useHeldPanel } from '../../lib/view/panel'

const ACCENTS = [['biru', 'Biru'], ['hijau', 'Hijau'], ['kuning', 'Kuning'], ['merah', 'Merah'], ['lilac', 'Lilac']]
/* 'oranye' sengaja tidak ada di daftar: 5 preset + roda warna = 6 chip × 36px
   (266px termasuk jarak), muat satu baris di layar ≥338px. */
const RAINBOW = 'conic-gradient(#FF4D4D, #FFD84D, #5BE07A, #4DD8E6, #4D7BFF, #D45BFF, #FF4D4D)'

const TITLES = {
  profile: 'Profil',
  edit: 'Nama',
  prefs: 'Preferensi',
  avara: 'Avara AI',
  data: 'Impor, ekspor & cadangan',
  wipe: 'Hapus data',
  lock: 'Keamanan',
  chat: 'Catat lewat chat',
}

/* Baris menu Kelola di halaman utama Pengaturan, dua kartu. Bentuknya
   [kunci panel Dashboard, ikon, warna kotak ikon (TINTS), judul]; ketukannya diserahkan ke
   `onOpen(kunci)` milik Dashboard, yang memegang urutan riwayat dan panelnya.
   Wallet memakai ikon `wallet`, bukan `sliders`, karena `sliders` sudah dipakai Preferensi.
   Tabungan bersama pakai teal (bukan purple) supaya beda dari Transaksi berulang. */
const KELOLA = [
  [
    ['saran', 'lightbulb', 'orange', 'Saran'],
    ['anggaran', 'chart', 'blue', 'Anggaran'],
    ['tujuan', 'piggy-bank', 'green', 'Tujuan tabungan'],
    ['bersama', 'users', 'teal', 'Tabungan bersama'],
  ],
  [
    ['kelola', 'wallet', 'slate', 'Wallet dan kategori'],
    ['hutang-piutang', 'hand-holding-dollar', 'pink', 'Hutang & Piutang'],
    ['berulang', 'repeat', 'purple', 'Transaksi berulang'],
  ],
]

/* Nama sub-halaman sebelum digabung → halaman penggantinya. Entri riwayat peramban
   yang dipulihkan setelah pembaruan aplikasi bisa masih membawa nama lama. */
const PAGE_ALIAS = { look: 'prefs', gajian: 'prefs', font: 'prefs', drive: 'data', file: 'data' }

/* Nilai singkat di kanan baris "Perbarui aplikasi" — pembaruan manual, lihat lib/pwa.js. */
const UPDATE_VALUE = {
  idle: 'Periksa',
  checking: 'Memeriksa…',
  available: '',
  installing: 'Memasang…',
  latest: 'Terbaru',
  offline: 'Butuh internet',
  unsupported: 'Tidak tersedia',
}

/* Panel Pengaturan: gabungan Profil dan menu Kelola, dibuka dari foto profil di bilah bawah
   (Dock) atau baris profil di Rail. Halaman utamanya (`main`) berisi kartu akun, menu Kelola
   keuangan, dan bagian Aplikasi; kartu akun membuka halaman `profile` (foto, nama, email,
   ringkasan, Keluar) dan seterusnya `edit` (ganti nama).

   Sub-halaman di dalam panel ini (profile, edit, prefs, data, wipe, lock, chat) memakai
   satu lapisan riwayat berkunci `profil`. Baris Kelola membuka PANEL lain milik Dashboard lewat
   `onOpen`, jadi komponen ini terlepas saat itu dan kembali di halaman utama.
   Lingkaran avatar di kartu akun bertanda `data-profil-avatar`: sasaran animasi foto di Modal. */
export default function Settings({ user, name, avatar, payday, online, summary, onChanged, onDataChanged, onSignOut, onClose, onOpen, onExport, closing, initialScroll = 0, initialPage = 'main' }) {
  const [page, setPage] = useState(() => (TITLES[initialPage] ? initialPage : 'main'))
  const [newName, setNewName] = useState(name)
  const [newPayday, setNewPayday] = useState(payday ?? 1)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [wipeText, setWipeText] = useState('')
  const [cropFile, setCropFile] = useState(null)
  const [photoOpen, setPhotoOpen] = useState(false)
  const [logOpen, setLogOpen] = useState(false)
  /* `|| null`: useHeldPanel menganggap nilai non-null (termasuk `false`) sebagai "ada panel". */
  const heldLog = useHeldPanel(logOpen || null)
  const photoBtnRef = useRef(null)
  const [sound, setSound] = useState(sfxOn())
  const [tts, setTtsState] = useState(ttsOn())
  const [ai, setAiState] = useState(aiOn())
  const [share, setShareState] = useState(shareOn())
  const [habits, setHabits] = useState(() => ({ ...lessonStats(readLessons(user.id)), words: wordCount(readWords(user.id)) }))
  const [auto, setAutoState] = useState(() => autoEnabled(user.id))
  /* Pembaruan aplikasi: manual. Tidak ada pengecekan berkala — lihat lib/pwa.js. */
  const upStatus = useUpdateStatus()
  const upReady = upStatus === 'available'
  useToastFrom(error, setError)
  useToastFrom(msg, setMsg, 'success')
  /* Ekspor dijalankan Dashboard (data transaksinya ada di sana); di sini hanya
     status sibuk dan penampil galat. */
  const runExport = async (kind) => {
    if (busy) return
    setBusy('ekspor-' + kind)
    try { await onExport(kind) } catch (e) { setError(e.message || 'Ekspor gagal') } finally { setBusy('') }
  }

  const [accent, setAccentState] = useState(getAccent())
  const [mode, setModeState] = useState(getTheme)
  const [amoled, setAmoledState] = useState(getAmoled)
  const [font, setFontState] = useState(getFont)
  const [fontSize, setFontSizeState] = useState(getFontSize)
  const [fontWeight, setFontWeightState] = useState(getFontWeight)
  const [fontOpen, setFontOpen] = useState(false)
  /* `|| null`: useHeldPanel menganggap nilai non-null (termasuk `false`) sebagai "ada panel". */
  const heldFont = useHeldPanel(fontOpen || null)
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
  /* Status kunci dibaca langsung dari localStorage tiap render supaya segar
     setelah kembali dari sub-halaman Keamanan. */
  const lock = lockInfo(user.id)

  const paydayValue = Number(newPayday)
  const paydayOk = Number.isInteger(paydayValue) && paydayValue >= 1 && paydayValue <= 31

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
  const go = (p) => {
    if (closing) return
    if (page === 'main') saveMainScroll()
    navTransition('push', () => { pushLayer(p, 'profil'); setPage(p) })
  }
  const goBack = () => {
    if (closing) return
    const st = typeof history.state === 'object' ? history.state : null
    if (st?.profil && st.profil !== 'main') history.back()
    else if (page !== 'main') navTransition('back', () => setPage('main'))
  }
  useLayerBack((st) => {
    if (closing) return
    const raw = st?.profil && st.profil !== 'main' ? st.profil : 'main'
    const next = PAGE_ALIAS[raw] ?? raw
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
  /* Penampil foto: lapisan riwayatnya sendiri, jadi tombol back perangkat
     menutup foto dulu (bukan panel Profil). Menutup dari tombol kita cukup
     setPhotoOpen(false); entri riwayat dikonsumsi oleh hook. */
  useViewLayer(photoOpen, () => setPhotoOpen(false), 'photo')
  /* Catatan perubahan: lembar bawah dengan lapisan riwayat sendiri, jadi back perangkat
     menutup lembarnya dulu; `useHeldPanel` menahannya ter-mount selama animasi turun. */
  useViewLayer(logOpen, () => setLogOpen(false), 'changelog')
  /* Pilihan font: lembar bawah dengan lapisan riwayat sendiri (pola yang sama). */
  useViewLayer(fontOpen, () => setFontOpen(false), 'font')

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
    goBack()
  }

  /* Tanggal gajian mengatur siklus anggaran. NULL/1 di database berarti
     bulan kalender, jadi pilihan 1 ditulis sebagai NULL. */
  const savePayday = async () => {
    const value = Number(newPayday)
    if (!Number.isInteger(value) || value < 1 || value > 31) return setError('Tanggal antara 1 sampai 31')
    setBusy('gajian')
    const { error } = await supabase.from('profiles')
      .update({ payday_day: value <= 1 ? null : value }).eq('id', user.id)
    setBusy('')
    if (error) return setError(error.message)
    setMsg('Tanggal gajian disimpan.')
    onChanged()
    goBack()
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
    const { error } = await supabase.rpc('wipe_my_data')
    setBusy('')
    if (error) return setError(error.message)
    setWipeText('')
    setMsg('Semua data keuanganmu sudah dihapus.')
    onDataChanged()
    goBack()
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

  return (
    <div ref={rootRef} data-flat="" className="mx-auto w-full max-w-md px-3 pb-[max(1.75rem,env(safe-area-inset-bottom))]">
      {/* Halaman utama: tombol tutup (X) di kiri; sub-halaman: panah kembali. */}
      <ScrollSeed key={page} y={page === 'main' ? mainScroll.current : 0} />
      <OneHeader key={page} title={page === 'main' ? 'Pengaturan' : TITLES[page]}
                 onBack={page === 'main' ? onClose : goBack}
                 backIcon={page === 'main' ? 'x' : 'chevron-left'}
                 backLabel={page === 'main' ? 'Tutup' : 'Kembali'} />

      {page === 'main' && (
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
                <span className="block truncate text-[13px] text-muted">{user.email ?? 'Akun tamu'}</span>
              </span>
              <Icon name="chevron-right" size={16} className="shrink-0 text-muted opacity-70" />
            </button>
          </div>

          {isGuest(user) && (
            <section className="mt-4 rounded-card border border-line bg-white p-4">
              <div className="flex items-start gap-3">
                <IconTile icon="alert" tint="amber" size={42} />
                <div className="min-w-0 flex-1">
                  <h2 className="m-0 text-[15px] font-extrabold">Kamu masuk sebagai tamu</h2>
                  <p className="mb-0 mt-1 text-[12.5px] leading-relaxed text-muted">
                    Datamu hanya ada di perangkat ini dan terhapus permanen kalau kamu keluar. Tautkan akun Google supaya aman dan bisa dibuka dari perangkat lain.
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
          )}

          {/* Di bawah foto profil, di atas Kelola: pintu masuk pengaturan Avara AI
              (sebelumnya tersembunyi di Preferensi). Ikon sama dengan tombol AI di beranda.
              Tanpa status/deskripsi di kanan — hanya judul, seperti baris menu lain. */}
          <Section>
            <Row icon="ai" tint="blue" title="Avara AI" onClick={() => go('avara')} />
          </Section>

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

          <Section label="Aplikasi">
            <Row icon="cloud" tint="blue" title="Impor, ekspor & cadangan" onClick={() => go('data')} />
          </Section>

          <Section>
            <Row icon="sliders" tint="pink" title="Preferensi" onClick={() => go('prefs')} />
            <Row icon="lock" tint="green" title="Keamanan" onClick={() => go('lock')} />
            {/* Satu-satunya pintu masuk adalah bot Telegram. Jalur notifikasi
                dimatikan (`CAPTURE_ENABLED` di `lib/notify.js`) karena di Chrome
                Android ia berakhir di "buka aplikasi + ketik", sama seperti
                menekan tombol Catat — jadi tidak layak ditawarkan. */}
            {telegramEnabled() && (
              <Row icon="chat" tint="purple" title="Catat lewat chat" onClick={() => go('chat')} />
            )}
          </Section>

          <Section>
            <Row icon="rotate" tint="slate" title={upReady ? 'Pembaruan tersedia' : 'Perbarui aplikasi'}
                 value={UPDATE_VALUE[upStatus] ?? UPDATE_VALUE.idle}
                 badge={upReady
                   ? <span className="shrink-0 rounded-full bg-[#E3F4EC] px-2 py-[3px] text-[10px] font-bold text-pos">Siap</span>
                   : null}
                 onClick={() => (upReady ? requestUpdateModal() : checkForUpdate())} />
            <Row icon="info" tint="slate" title="Catatan perubahan" value={`Build v${__APP_VERSION__}`}
                 onClick={() => setLogOpen(true)} />
          </Section>
        </>
      )}

      {page === 'profile' && (
        <>
          <div className="mt-2 flex flex-col items-center">
            <div className="relative">
              {avatar ? (
                <button type="button" ref={photoBtnRef} onClick={() => setPhotoOpen(true)} aria-label="Perbesar foto"
                        className="block cursor-pointer rounded-full">
                  {avatarBox('h-24 w-24 text-[36px]')}
                </button>
              ) : avatarBox('h-24 w-24 text-[36px]')}
              <label aria-label="Ganti foto"
                     className={'absolute -bottom-1 -right-1 grid h-9 w-9 cursor-pointer place-items-center rounded-[12px] bg-brand-500 text-white ring-4 ring-[var(--base)] ' + (photoOff ? 'opacity-50' : '')}>
                <Icon name="camera" size={18} />
                <input type="file" accept="image/*" className="hidden" disabled={photoOff} onChange={pickPhoto} />
              </label>
            </div>
            <label className={'mt-4 flex h-10 cursor-pointer items-center rounded-full bg-[var(--chip)] px-6 text-[14px] font-bold text-brand-600 ' + (photoOff ? 'opacity-50' : '')}>
              {busy === 'photo' ? 'Mengunggah...' : 'Ganti foto'}
              <input type="file" accept="image/*" className="hidden" disabled={photoOff} onChange={pickPhoto} />
            </label>
            {!online && <p className="mb-0 mt-2 px-2 text-center text-[12px] text-muted">Mengubah nama dan foto butuh internet.</p>}
          </div>

          <Section>
            <Row title="Nama" value={clip(name)} onClick={() => go('edit')} />
            <Row title="Email" value={clip(user.email ?? 'Akun tamu')} />
          </Section>

          {summary && (
            <Section>
              <Row title="Transaksi" value={nums(summary.txs)} />
              <Row title="Wallet" value={nums(summary.wallets)} />
              {summary.since && <Row title="Sejak" value={summary.since} />}
            </Section>
          )}

          <Section>
            <Row center danger title="Keluar" onClick={onSignOut} />
          </Section>
        </>
      )}

      {page === 'edit' && (
        <>
          <div className="mt-2 flex items-center gap-3 rounded-card border border-line bg-white px-4 focus-within:border-brand-500">
            <label htmlFor="display-name" className="shrink-0 text-[15px] font-semibold">Nama</label>
            <input id="display-name" className="min-h-14 min-w-0 flex-1 bg-transparent text-right text-[15px] text-muted outline-none focus:text-ink"
                   value={newName} onChange={(e) => setNewName(e.target.value)} />
          </div>
          <button className={btn + ' mt-5 w-full'} disabled={!online || !!busy || newName.trim() === name} onClick={saveName}>
            {busy === 'name' ? 'Menyimpan...' : 'Simpan nama'}
          </button>
          {!online && <p className="mb-0 mt-2 px-2 text-[12px] text-muted">Mengubah nama dan foto butuh internet.</p>}
        </>
      )}

      {page === 'avara' && (
        <>
          <Section>
            <Row icon="ai" tint="blue" title="Avara AI"
                 desc="Memahami ucapan dan merapikan teks hasil scan struk. Foto tidak pernah dikirim."
                 trailing={<Switch checked={ai} label="Avara AI"
                                   onChange={(v) => { setAiState(v); setAi(v) }} />} />
            <Row icon="mic" tint="teal" title="Kebiasaan suara"
                 trailing={habits.patterns || habits.words ? (
                   <button type="button" className={pillBtn2}
                           onClick={() => { forgetLessons(user.id); forgetWords(user.id); setHabits({ ...lessonStats(readLessons(user.id)), words: 0 }); setMsg('Kebiasaan suara dilupakan.') }}>
                     Lupakan
                   </button>
                 ) : null} />
            <Row icon="users" tint="green" title="Bagikan kosakata anonim"
                 trailing={<Switch checked={share} label="Bagikan kosakata anonim"
                                   onChange={(v) => { setShareState(v); setShare(v) }} />} />
          </Section>
        </>
      )}

      {page === 'prefs' && (
        <>
          <Section label="Tampilan">
            <ThemeCards mode={mode}
                        onChange={(k) => withThemeTransition(() => flushSync(() => { setModeState(k); setTheme(k) }))} />
            {mode !== 'light' && (
              <Row icon="moon" tint="slate" title="Hitam AMOLED" 
                   trailing={<Switch checked={amoled} label="Hitam AMOLED"
                                     onChange={(v) => withThemeTransition(() => flushSync(() => { setAmoledState(v); setAmoled(v) }))} />} />
            )}
            <Row title="Warna aksen" desc={accentName} stack>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex gap-2.5" role="radiogroup" aria-label="Warna aksen">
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
              {pickerOpen && (
                <div className="anim-drop mt-3 rounded-2xl border border-line bg-white p-3">
                  <ColorPicker value={draft} onChange={changeDraft} />
                  <div className="mt-3 flex gap-2">
                    <button type="button" className={btn2 + ' flex-1'} onClick={closePicker}>Batal</button>
                    <button type="button" className={btn + ' flex-1'} onClick={applyDraft}>Pakai</button>
                  </div>
                </div>
              )}
            </Row>
            <Row icon="font" tint="slate" title="Font" value={fontOf(font).label} onClick={() => setFontOpen(true)} />
            <SliderRow icon="text-size" tint="slate" title="Ukuran font" value={fontSizeLabel(fontSize)}
                       current={fontSize} min={FS_MIN} max={FS_MAX} step={FS_STEP} minLabel="A" maxLabel="A"
                       onChange={changeFontSize} onCommit={commitFontSize} />
            <SliderRow icon="text-bold" tint="slate" title="Ketebalan font" value={fontWeightLabel(fontWeight)}
                       current={fontWeight} min={FW_MIN} max={FW_MAX} step={FW_STEP} minLabel="A" maxLabel="A"
                       onChange={changeFontWeight} onCommit={commitFontWeight} />
          </Section>

          <Section label="Suara">
            <Row icon="bell" tint="pink" title="Suara sistem"
                 trailing={<Switch checked={sound} label="Suara sistem"
                                   onChange={(v) => { setSound(v); setSfx(v); if (v) playSfx('success') }} />} />
            <Row icon="headphones" tint="blue" title="Suara AI"
                 trailing={<Switch checked={tts} label="Suara AI"
                                   onChange={(v) => { setTtsState(v); setTts(v); if (v) speak('Suara AI aktif') }} />} />
          </Section>

          <Section label="Siklus anggaran">
            <PaydayField value={newPayday} onChange={(d) => { setNewPayday(d); setError('') }} />
          </Section>
          <button className={btn + ' mt-5 w-full'} disabled={!online || !!busy || !paydayOk} onClick={savePayday}>
            {busy === 'gajian' ? 'Menyimpan...' : 'Simpan tanggal gajian'}
          </button>
          {!online && <p className="mb-0 mt-2 px-2 text-[12px] text-muted">Menyimpan tanggal gajian butuh internet.</p>}
        </>
      )}

      {page === 'data' && (
        <>
          {/* Impor membuka panel milik Dashboard (kembali ke menu Pengaturan);
              ekspor mengunduh seluruh transaksi tanpa filter. */}
          <Section label="Impor & ekspor">
            <Row icon="upload" tint="amber" title="Impor transaksi" disabled={!!busy}
                 onClick={() => { if (!closing) onOpen('impor', mainScroll.current) }} />
            <Row icon="download" tint="blue" title="Ekspor semua transaksi (CSV)" disabled={!!busy}
                 onClick={() => runExport('csv')} />
            <Row icon="file" tint="slate" title="Laporan PDF semua transaksi" disabled={!!busy}
                 value={busy === 'ekspor-pdf' ? 'Membuat…' : ''} onClick={() => runExport('pdf')} />
          </Section>
          <DriveBackup user={user} online={online} onRestored={onDataChanged}
                       auto={auto} onAuto={(v) => { setAutoState(v); saveAuto(user.id, v) }} />
          <FileBackup user={user} online={online} onRestored={onDataChanged} />
          <Section>
            <Row danger icon="trash" title="Hapus semua data" onClick={() => go('wipe')} />
          </Section>
        </>
      )}
      {page === 'chat' && <ChatLink user={user} online={online} />}
      {page === 'lock' && <LockSettings user={user} />}

      {page === 'wipe' && (
        <div className="mt-2 rounded-card border border-line bg-white p-4">
          <div className="flex items-start gap-3">
            <IconTile icon="alert" tint="red" size={38} />
            <p className="m-0 text-[12px] leading-relaxed text-muted">
              Menghapus semua transaksi, wallet, investasi, anggaran, dan jadwal berulang milikmu. Tabungan bersama
              dan akun Google-mu tidak ikut terhapus. Cadangan di Drive tetap ada — sebaiknya cadangkan dulu.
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

      {heldLog.mounted && <ChangelogSheet closing={heldLog.closing} onClose={() => setLogOpen(false)} />}
      {heldFont.mounted && <FontSheet closing={heldFont.closing} value={font} onPick={pickFont} onClose={() => setFontOpen(false)} />}

      {avatar && (
        <PhotoViewer open={photoOpen} avatar={avatar} fromRef={photoBtnRef} onClose={() => setPhotoOpen(false)} />
      )}
    </div>
  )
}
