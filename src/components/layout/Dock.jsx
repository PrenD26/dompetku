import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from '../ui/Icon'
import { LogoMark } from '../ui/Logo'
import { useViewLayer } from '../../lib/view/history'
import { useHeldPanel } from '../../lib/view/panel'
import { SCROLL_UNLOCKED, isScrollLocked, lockScroll, unlockScroll } from '../../lib/view/scrolllock'
import { reduced } from '../../lib/view/smooth'
import { gerakMs } from '../../lib/view/gerak'
import { VOICE_HOLD_MS } from '../../lib/view/voicePill'
import { jellyGeser, diTepi } from '../../lib/view/jelly'
import { haptik } from '../../lib/view/ketuk'
import { NAV_ANIM_MS, NAV_FRAMES } from '../../lib/view/navAnim'
import { useDockGlass } from '../../lib/view/navStyle'
import { NAV_ITEMS } from './items'

/* Bilah navigasi HP bergaya Material 3, versi ringkas: bilah penuh di dasar layar
   (±72 px, ikon dinaikkan 8 px dari dasar), lima menu dari `items` (Ringkasan, Riwayat, Rencana, Kekayaan, Investasi), ikon saja
   tanpa label, penanda aktif berupa pil 64 x 32 di belakang ikon. Penanda itu SATU elemen untuk
   seluruh bilah, diukur dari item aktif lalu digeser dengan transform — jadi pindah menu terlihat
   sebagai pil yang meluncur, bukan dua pil yang berkedip. Ikon yang baru aktif bergerak khas
   (`lib/view/navAnim.js`). Menunya sama persis dengan
   varian Dock; yang beda hanya bentuk bilahnya. Pengaturan tidak ada di bilah: ia dibuka
   dari foto profil di header (`ProfileButton`), yang juga asal animasi panelnya.

   Tombol Catat (FAB persegi membulat 52 px) melayang di kanan atas bilah. Ketuk =
   form Catat seperti biasa. Tahan ±0,4 detik = menu cepat (Scan struk, Transfer,
   Pemasukan, Pengeluaran). Menu yang terbuka ditutup dengan ketuk bagian gelap,
   tombol silang, Esc, atau back sistem: menu mendorong satu entri riwayat
   (`useViewLayer`, kunci `fab`), jadi back menutup menu dulu, bukan halaman.
   Selama menu terbuka halaman di belakang dikunci (`lockScroll`) dan latar gelapnya `touch-none`,
   jadi tidak bisa digulir.
   Menutup juga beranimasi: `useHeldPanel` menahan menu ter-mount ±240 ms, selama itu
   keempat pilihan turun kembali ke tombol (yang terjauh lebih dulu, kebalikan urutan
   muncul) dan latar gelap memudar. `open` tetap sumber kebenaran untuk logika
   (riwayat, Esc, aria); hanya penggambarannya yang menunggu.
   Prop `variant="dock"` (Preferensi → Navigasi) mengganti bilah menjadi Dock gaya One UI: kapsul
   melayang membulat penuh dengan `items` yang sama, tab aktif = kapsul tonal selebar satu item (`NavCap`, kelas `.nav-float` / `.nav-cap`),
   dan tombol Catat bulat. Logika Catat, menu tahan-+, dan tombol AI sama di kedua varian.
   Preferensi → Navigasi → `Dock kaca` menambahkan `.dock-glass`: kapsul jadi tembus pandang
   dengan blur kaca beku (transparansi + blur seperti iOS). Hanya berlaku di varian dock.
   Warna dari `--dock-pill` dan token tema lain; kelasnya `.nav-bar` / `.nav-pill` /
   `.fab-item` ada di index.css (blok "Bilah navigasi HP"). Kelas `.dock*` lama hanya
   dipakai Rail (laptop) dan SegTabs.

   Petunjuk "Tahan + untuk pilihan cepat" tampil satu kali seumur perangkat
   (`avara:hint-tahan` di localStorage), 1,2 detik setelah `hintReady` benar, lalu
   hilang sendiri; hilang juga bila tombol disentuh. Ia dianggap sudah dilihat
   begitu tampil, atau begitu menu cepat pernah dibuka.

   Tombol asisten AI (lingkaran 44 px, ikon bintang berkilau sama dengan pil suara, tint aksen lembut `.ai-fab`) ada di kiri tombol Catat.
   Muncul bila `onVoiceTap` diberikan dan hilang selama pil AI tampil (`voiceOn`), karena pil itu
   sendiri yang dipakai untuk bicara atau mengetik. Dua gestur:
   - Tahan ≥ VOICE_HOLD_MS = mikrofon menyala (`onVoice`, hanya bila pengenal suara didukung) dan
     lepas = ucapan diproses (`onVoiceRelease`). Mikrofon baru dinyalakan setelah tahan itu terlewati,
     bukan saat jari turun, supaya ketukan singkat tidak sempat menyalakannya.
   - Ketuk singkat = pil dengan kolom ketik (`onVoiceTap`, menerima tombolnya sebagai asal animasi).
     Tetap bisa dipakai di peramban tanpa pengenal suara (kolomnya tanpa tombol mik).
   Saat pil selesai menyusut, `voiceOn` baru kembali false: tombol AI muncul dan
   memantul kecil di tempat asalnya.

   Props: { tab, onTab, onAdd, onQuick, hintReady, onVoice, onVoiceTap, onVoiceRelease,
   voiceDisabled, voiceOn, variant, items }. `onQuick` menerima
   'scan' | 'transfer' | 'pemasukan' | 'pengeluaran'. */
const QUICK = [
  ['scan', 'Scan struk', 'av-scan'],
  ['transfer', 'Transfer', 'av-transfer'],
  ['pemasukan', 'Pemasukan', 'flow-in'],
  ['pengeluaran', 'Pengeluaran', 'flow-out'],
]
const HOLD_MS = 400
const EXIT_MS = 240 // 3 jeda × 22 ms + 160 ms animasi keluar (.fab-item.is-out) + sedikit ekor
const HINT_KEY = 'avara:hint-tahan'
const hintSeen = () => {
  try { return localStorage.getItem(HINT_KEY) === '1' } catch { return true }
}
const markHintSeen = () => {
  try { localStorage.setItem(HINT_KEY, '1') } catch { /* penyimpanan penuh atau diblokir */ }
}

/* Ikon menu: bergerak sekali saat tabnya BARU dipilih. Tidak saat bilah pertama tampil, tidak saat
   tab aktif diketuk lagi, dan tidak saat animasi dimatikan. */
function NavIcon({ icon, active }) {
  const ref = useRef(null)
  const was = useRef(active)
  useLayoutEffect(() => {
    if (!active) { was.current = false; return undefined }
    if (was.current || reduced()) return undefined
    const parts = [...ref.current.querySelectorAll('[data-a]')]
    const ms = gerakMs(NAV_ANIM_MS)
    let raf = 0
    let start = null
    const draw = (t) => parts.forEach((el) => el.setAttribute('transform', NAV_FRAMES[el.dataset.a](t)))
    const clear = () => parts.forEach((el) => el.removeAttribute('transform'))
    const step = (now) => {
      start ??= now
      const t = Math.min(1, (now - start) / ms)
      if (t < 1) { draw(t); raf = requestAnimationFrame(step) } else { clear(); was.current = true }
    }
    draw(0)
    raf = requestAnimationFrame(step)
    return () => { cancelAnimationFrame(raf); clear() }
  }, [active])
  return <span ref={ref} className="grid place-items-center"><Icon name={icon} size={24} outline={!active} nav /></span>
}

/* Label tombol hanya untuk pembaca layar: bilah kini ikon saja, tanpa teks di
   bawahnya. */
function NavButton({ icon, label, active = false, onClick, itemKey }) {
  return (
    <button type="button" onClick={onClick} data-nav-item={itemKey}
            aria-label={label} aria-current={active ? 'page' : undefined}
            className="relative z-10 flex min-w-0 flex-1 cursor-pointer items-center justify-center transition-colors">
      <span className={'nav-pill' + (active ? ' is-on' : '')}><NavIcon icon={icon} active={active} /></span>
    </button>
  )
}

/* Varian Dock: tab aktif ditandai kapsul tonal selebar satu item (`--chip`),
   digambar oleh satu pil `.nav-indicator` di bilah, bukan latar per tombol. */
function NavCap({ icon, label, active = false, onClick, itemKey }) {
  return (
    <button type="button" onClick={onClick} data-nav-item={itemKey}
            aria-label={label} aria-current={active ? 'page' : undefined}
            className={'nav-cap relative z-10 flex h-12 min-w-0 flex-1 cursor-pointer items-center justify-center '
              + (active ? 'is-on text-brand-600' : 'text-muted')}>
      <NavIcon icon={icon} active={active} />
    </button>
  )
}

export default function Dock({ tab, onTab, onAdd, onQuick, hintReady = false, onVoice, onVoiceTap, onVoiceRelease, voiceDisabled = false, voiceOn = false, variant = 'classic', items = NAV_ITEMS, enter = false }) {
  const [open, setOpen] = useState(false)
  const [hint, setHint] = useState(false)
  const [returning, setReturning] = useState(false)
  /* Kaca beku untuk kapsul dock (Preferensi → Navigasi). Diterapkan sebagai
     kelas, bukan gaya inline, supaya tema dan fallback blur tetap di CSS. */
  const glass = useDockGlass()
  /* FAB (AI + Catat) disembunyikan saat gulir turun supaya konten penuh terbaca;
     muncul lagi saat gulir naik atau di paling atas. Menu cepat yang terbuka
     selalu menahan FAB tetap terlihat. */
  const [fabHidden, setFabHidden] = useState(false)
  /* Pil penanda aktif, diukur dari item aktif (mekanisme yang sama dengan Rail
     dan SegTabs): posisi dan ukuran ditulis sebagai transform, jadi hanya
     compositor yang bekerja dan tidak ada tata letak halaman yang dihitung
     ulang. Diukur sebelum dilukis supaya frame pertama sudah di tempat benar. */
  const navRef = useRef(null)
  const pillRef = useRef(null)
  const prevTab = useRef(tab)
  const [pill, setPill] = useState(null)
  const [siap, setSiap] = useState(false)
  const tabIdx = items.findIndex(([key]) => key === tab)
  /* Pindah menu: pil penanda meluncur sambil memantul kenyal (jelly), serentak dengan
     animasi ikonnya (`NavIcon`). Pilihan pertama tidak dianimasikan. */
  useLayoutEffect(() => {
    if (prevTab.current === tab) return
    const dari = items.findIndex(([key]) => key === prevTab.current)
    prevTab.current = tab
    jellyGeser(pillRef.current, {
      dir: dari < 0 || tabIdx >= dari ? 1 : -1,
      tepi: diTepi(tabIdx, items.length),
    })
  }, [tab, tabIdx, items])
  /* Getar ringan saat ketukan selesai (klik). */
  const ketukTab = (key) => { haptik(); onTab(key) }
  const measure = useCallback(() => {
    const nav = navRef.current
    if (!nav) return
    const active = nav.querySelector('[data-nav-item][aria-current="page"]')
    if (!active) { setPill(null); return }
    /* Klasik: yang disorot kotak 64 x 32 di tengah tombol, bukan seluruh slot. */
    const target = active.querySelector('.nav-pill') || active
    const nb = nav.getBoundingClientRect()
    const ab = target.getBoundingClientRect()
    setPill({ x: ab.left - nb.left, y: ab.top - nb.top, w: ab.width, h: ab.height })
  }, [])
  useLayoutEffect(() => { measure() }, [measure, tab, variant, items])
  /* Transisi pil baru dinyalakan setelah frame pertama: pil yang baru terukur
     langsung tampil di tempatnya, tidak meluncur dari pojok kiri atas bilah. */
  useEffect(() => {
    if (!pill || siap) return undefined
    const id = requestAnimationFrame(() => setSiap(true))
    return () => cancelAnimationFrame(id)
  }, [pill, siap])
  useEffect(() => {
    const nav = navRef.current
    if (!nav || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(nav)
    for (const b of nav.querySelectorAll('[data-nav-item]')) ro.observe(b)
    window.addEventListener('resize', measure)
    /* Font web bisa selesai dimuat setelah frame pertama: lebar label berubah
       tanpa mengubah ukuran bilah, jadi ResizeObserver tidak menangkapnya. */
    if (typeof document !== 'undefined' && document.fonts?.ready) document.fonts.ready.then(measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [measure, variant, items])
  const voiceBtn = useRef(null)
  const holdArc = useRef(null)
  const holdAnim = useRef(null)
  const voiceUp = useRef(null)
  const voiceTimer = useRef(0)
  const wasVoice = useRef(voiceOn)
  const lastY = useRef(typeof window !== 'undefined' ? window.scrollY : 0)
  const menu = useHeldPanel(open || null, () => (reduced() ? 0 : EXIT_MS))
  const timer = useRef(0)
  const held = useRef(false)
  const stop = () => { clearTimeout(timer.current); timer.current = 0 }
  useEffect(() => stop, [])
  useEffect(() => () => {
    clearTimeout(voiceTimer.current)
    holdAnim.current?.cancel()
    if (!voiceUp.current) return
    window.removeEventListener('pointerup', voiceUp.current)
    window.removeEventListener('pointercancel', voiceUp.current)
    voiceUp.current = null
  }, [])

  /* Arah gulir: turun ≥ 12 px → sembunyi; naik ≥ 12 px atau y≈0 → tampil.
     rAF supaya tidak memicu setState di setiap pixel.
     Selama gulir dikunci (sheet/modal): `body` fixed membuat `scrollY` jadi 0
     dan seolah "sampai atas", jadi event itu diabaikan supaya FAB tidak sempat
     muncul lalu turun lagi saat kunci dilepas. */
  useEffect(() => {
    let ticking = false
    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        ticking = false
        if (isScrollLocked()) return
        const y = window.scrollY
        const dy = y - lastY.current
        lastY.current = y
        if (y < 24) { setFabHidden(false); return }
        if (dy > 12) setFabHidden(true)
        else if (dy < -12) setFabHidden(false)
      })
    }
    const onUnlock = () => { lastY.current = window.scrollY }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener(SCROLL_UNLOCKED, onUnlock)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener(SCROLL_UNLOCKED, onUnlock)
    }
  }, [])
  /* Ganti tab / buka menu: pastikan FAB terlihat lagi. */
  useEffect(() => { setFabHidden(false); lastY.current = window.scrollY }, [tab])
  useEffect(() => { if (open) setFabHidden(false) }, [open])

  /* Tahan tombol AI = mulai dengar lalu lepas = proses. Ketuk singkat = pil ketik.
     `pointerup` dipasang di window karena tombol AI langsung hilang saat pil terbuka. */
  const voiceDown = (e) => {
    if (e.button != null && e.button !== 0) return
    if (open) { setOpen(false); return }
    if (voiceDisabled || !onVoiceTap) return
    e.preventDefault()
    const el = voiceBtn.current
    let held = false
    clearTimeout(voiceTimer.current)
    /* Cincin terisi selama jari menahan tombol: penanda waktu tahan sebelum mikrofon
       menyala. Hanya atribut stroke, jadi tidak bentrok dengan skala `:active`. */
    holdAnim.current?.cancel()
    holdAnim.current = null
    if (onVoice && holdArc.current && !reduced()) {
      holdAnim.current = holdArc.current.animate(
        [{ strokeDashoffset: '150.8px' }, { strokeDashoffset: '0px' }],
        { duration: VOICE_HOLD_MS, easing: 'linear', fill: 'forwards' },
      )
    }
    if (onVoice) {
      voiceTimer.current = window.setTimeout(() => {
        voiceTimer.current = 0
        held = true
        onVoice(el)
      }, VOICE_HOLD_MS)
    }
    const up = () => {
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      voiceUp.current = null
      clearTimeout(voiceTimer.current)
      voiceTimer.current = 0
      holdAnim.current?.cancel()
      holdAnim.current = null
      if (held) onVoiceRelease?.()
      else onVoiceTap(el)
    }
    voiceUp.current = up
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  /* `voiceOn` baru turun setelah pil selesai menyusut (Dashboard menahannya selama animasi
     tutup), jadi tombol AI yang muncul di sini sudah mendarat tepat di asalnya. Pantulan
     dipasang di layout effect supaya frame pertama tombol tidak tampil tanpa animasi. */
  useLayoutEffect(() => {
    if (wasVoice.current && !voiceOn && !reduced()) setReturning(true)
    wasVoice.current = voiceOn
  }, [voiceOn])
  useEffect(() => {
    if (!returning) return undefined
    const t = setTimeout(() => setReturning(false), gerakMs(360))
    return () => clearTimeout(t)
  }, [returning])
  useViewLayer(open, () => setOpen(false), 'fab')
  /* Menu terbuka = halaman di belakang tidak boleh bergulir (terkunci sampai animasi tutup selesai).
     Dipasang di layout effect, sebelum paint: `lockScroll` merelayout seluruh dokumen (body jadi
     `position: fixed`), jadi kalau jatuh setelah frame pertama, reflow-nya memotong animasi
     pilihan menu yang baru mulai. */
  useLayoutEffect(() => {
    if (!menu.mounted) return undefined
    lockScroll()
    return unlockScroll
  }, [menu.mounted])
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => {
    if (!hintReady || hintSeen()) return undefined
    const show = window.setTimeout(() => { markHintSeen(); setHint(true) }, 1200)
    const hide = window.setTimeout(() => setHint(false), 6200)
    return () => { clearTimeout(show); clearTimeout(hide) }
  }, [hintReady])

  /* Tahan: pewaktu dimulai saat jari turun dan dibatalkan saat jari naik/keluar.
     Setelah menu terbuka, ketukan yang menyusul saat jari diangkat (`click`)
     diabaikan lewat `held`, supaya tidak langsung membuka form Catat. */
  const down = (e) => {
    if (e.button != null && e.button !== 0) return
    held.current = false
    setHint(false)
    stop()
    timer.current = window.setTimeout(() => {
      timer.current = 0
      held.current = true
      markHintSeen()
      setOpen(true)
    }, HOLD_MS)
  }
  const click = () => {
    if (held.current) { held.current = false; return }
    if (open) { setOpen(false); return }
    onAdd()
  }

  /* Menutup menu memanggil history.back() (lihat `useViewLayer`). Panel yang dibuka
     pilihan ini mendorong entri riwayatnya sendiri, jadi ia harus menunggu popstate
     itu tiba; kalau tidak, back yang tertunda justru menutup panel yang baru dibuka.
     Cadangan 600 ms bila popstate tidak pernah datang. */
  const pick = (key) => {
    setOpen(false)
    let done = false
    let t = 0
    const go = () => {
      if (done) return
      done = true
      window.removeEventListener('popstate', go)
      clearTimeout(t)
      onQuick?.(key)
    }
    window.addEventListener('popstate', go)
    t = window.setTimeout(go, 600)
  }

  const pillStyle = pill
    ? {
        width: pill.w, height: pill.h,
        transform: `translate3d(${pill.x}px, ${pill.y}px, 0)`,
        opacity: 1,
        ...(siap ? null : { transition: 'none' }),
      }
    : null

  return (
    <div className={'pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-end lg:hidden' + (enter ? ' app-rise app-rise-dock' : '')}>
      {menu.mounted && (
        <button type="button" aria-label="Tutup menu catat" tabIndex={-1} onClick={() => setOpen(false)}
                className={'scrim touch-none fixed inset-0 z-10 cursor-default bg-black/25 '
                  + (menu.closing ? 'anim-fade-out pointer-events-none' : 'anim-fade pointer-events-auto')} />
      )}
      {/* Kelompok FAB: slide + fade ke bawah saat gulir turun; nav-bar di bawahnya tetap. */}
      {/* FAB z lebih rendah dari nav (z-30) supaya slide-sembunyi lewat belakang bilah. */}
      <div className={'dock-fabs relative z-10 mb-3 mr-4 flex flex-col items-end gap-2'
            + (fabHidden && !open && !menu.mounted ? ' is-hidden' : '')}>
        {menu.mounted && (
          <div role="menu" aria-label="Catat cepat" aria-hidden={menu.closing || undefined} className="flex flex-col items-end gap-2">
            {QUICK.map(([key, label, icon], i) => (
              <button key={key} type="button" role="menuitem" onClick={() => pick(key)} tabIndex={menu.closing ? -1 : undefined}
                      className={'fab-item flex h-11 cursor-pointer items-center gap-2.5 rounded-full bg-white py-0 pl-2 pr-4 text-[14px] font-semibold text-ink pop-shadow '
                        + (menu.closing ? 'is-out pointer-events-none' : 'pointer-events-auto')}
                      style={{ animationDelay: `${gerakMs(menu.closing ? i * 22 : (QUICK.length - 1 - i) * 28)}ms` }}>
                <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-100 text-brand-600"><Icon name={icon} size={16} ui /></span>
                {label}
              </button>
            ))}
          </div>
        )}
        {hint && !open && (
          <div role="status" className="pointer-events-none absolute bottom-full right-0 mb-2 whitespace-nowrap rounded-xl bg-ink px-3 py-2 text-xs font-semibold text-[var(--base)] pop-shadow">
            Tahan + untuk pilihan cepat
          </div>
        )}
        <div className="flex items-center gap-3">
          {onVoiceTap && !voiceOn && (
            <button type="button" ref={voiceBtn} onPointerDown={voiceDown}
                    onClick={(e) => { if (e.detail) return; onVoiceTap(voiceBtn.current) }}
                    disabled={voiceDisabled} aria-label={onVoice ? 'Asisten AI Avara: ketuk untuk mengetik, tahan untuk bicara' : 'Asisten AI Avara: ketuk untuk mengetik'}
                    className={'ai-fab relative pointer-events-auto grid h-11 w-11 shrink-0 cursor-pointer touch-none select-none place-items-center rounded-full disabled:cursor-not-allowed disabled:opacity-60'
                      + (glass && variant === 'dock' ? ' dock-glass bulk-glass relative' : ' pop-shadow')
                      + (returning ? ' is-returning' : '')}>
              <svg aria-hidden="true" viewBox="0 0 54 54" className="ai-hold-ring">
                <circle ref={holdArc} cx="27" cy="27" r="24" />
              </svg>
              <LogoMark size={24} />
            </button>
          )}
          <button type="button" onPointerDown={down} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
                  onClick={click} onContextMenu={(e) => e.preventDefault()}
                  onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); setOpen(true) } }}
                  aria-label={open ? 'Tutup menu catat' : 'Catat transaksi'} aria-haspopup="menu" aria-expanded={open}
                  className={'pointer-events-auto grid h-[52px] w-[52px] shrink-0 cursor-pointer select-none place-items-center bg-brand-500 text-white pop-shadow '
                    + (variant === 'dock' ? 'rounded-full' : 'rounded-[15px]')}
                  style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}>
            <span className="grid place-items-center transition-transform duration-200" style={{ transform: open ? 'rotate(45deg)' : 'none' }}>
              <Icon name="plus" size={24} />
            </span>
          </button>
        </div>
      </div>
      {variant === 'dock' ? (
        <nav ref={navRef} aria-label="Menu utama"
             className={'nav-float pointer-events-auto relative z-30 mb-[max(0.75rem,env(safe-area-inset-bottom))] flex w-[calc(100%-1.5rem)] items-center self-center px-2'
               + (glass ? ' dock-glass' : '')}>
          {pill && <span ref={pillRef} aria-hidden="true" className="dock-indicator nav-indicator nav-indicator-cap" style={pillStyle} />}
          {items.map(([key, label, icon]) => (
            <NavCap key={key} itemKey={key} icon={icon} label={label} active={tab === key} onClick={() => ketukTab(key)} />
          ))}
        </nav>
      ) : (
        <nav ref={navRef} aria-label="Menu utama"
             className="nav-bar pointer-events-auto relative z-30 flex w-full px-2 pb-[calc(max(1rem,env(safe-area-inset-bottom))+0.5rem)] pt-4">
          {pill && <span ref={pillRef} aria-hidden="true" className="dock-indicator nav-indicator nav-indicator-pill" style={pillStyle} />}
          {items.map(([key, label, icon]) => (
            <NavButton key={key} itemKey={key} icon={icon} label={label} active={tab === key} onClick={() => ketukTab(key)} />
          ))}
        </nav>
      )}
    </div>
  )
}
