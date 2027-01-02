import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { Browser } from '@capacitor/browser'
import { EVENT } from '../../lib/view/toast'
import { playSfx } from '../../lib/view/sfx'
import Icon from './Icon'
import { snapDebu } from '../../lib/view/debu'

/* Snackbar gaya Material 3 / One UI: pil gelap setinggi 56 px selebar teksnya (pesan pendek ringkas,
   pesan panjang melebar sampai lebar maksimum host), satu baris teks,
   satu aksi teks di kanan (area ketuk 44 px). Tidak ada garis progres atau tombol X;
   pesan hilang sendiri. Pesan panjang tanpa aksi (dua baris) diberi "Tutup".

   Jenis terbaca dari NADA (`--tone`, diset per `data-toast` di index.css): lingkaran ikon di kiri,
   rona tipis di latar kartu, dan bingkai dalam sehalus rambut. Sukses hijau, galat merah,
   peringatan kuning, info biru. Ikonnya ilustrasi sesuai kejadian: `opts.icon` (nama ikon di
   Icon.jsx) bila pemanggil menyebutnya, `icon: false` untuk mematikan tebakan, kalau tidak ditebak
   dari isi pesan (`ILLU`: dihapus = tempat sampah, disalin = salinan, dst). Tanpa tebakan: centang
   yang tergambar sendiri (sukses), tanda seru (galat/peringatan), huruf i (info). Ilustrasi pada
   toast sukses diberi lencana centang kecil. Gerak mikro semuanya CSS (`.snack-*`): ikon
   membal setelah pil melebar, centang tergambar, cincin sukses, kartu galat bergetar, ikon
   peringatan bergoyang.

   Toast sukses/info yang mengabarkan perubahan data punya JENIS AKSI (`ACT`: tambah, ubah, hapus,
   arsip, pulihkan) dengan warna dan gerak sendiri (`data-act`), ditebak dari pesan atau diberi lewat
   `opts.act`. Ikonnya dikelilingi percikan (`.snack-burst`) saat mendarat dan cincin tipis
   (`.snack-timer`) yang menyusut selama sisa waktu tampil (berhenti selagi toast ditahan). Semuanya mati bersama `.anim-toast` saat gerak dikurangi. Setelah tetesan
   mendarat, pita kilau tipis menyapu pil sekali dari kiri ke kanan; saat isi ditimpa, isi baru naik
   sedikit dengan pantulan dan kilaunya ikut diulang.

   Warna dari token `--snack-*` (index.css): gelap di mode terang, TERANG di mode
   gelap (permukaan terbalik, seperti Material 3).

   Letaknya di ATAS, tengah layar, tepat di bawah lubang kamera depan. Toast baru "menetes" dari
   lubang itu (titik → tetesan menggantung → jatuh → melebar jadi pil) dan saat hilang menyusut
   jadi tetesan lalu tertarik kembali ke lubang. Di APK, cincin cahaya (`.snack-halo`) berputar mengitari lubang
   sebelum tetesan jatuh dan sesudah tetesan naik. Animasinya murni CSS (`.anim-toast`,
   `.anim-toast-out`, `clip-path` + `translateY`); posisi lubang diatur token `--snack-cam` di
   index.css.

   Hanya SATU kartu (tidak ditumpuk). Pesan yang sama hanya membuat kartu berdenyut. Pesan lain
   membuat kartu lama hancur jadi debu (lib/view/debu.js) dan kartu baru muncul di tempatnya; kartu
   lama dijamin terbaca dulu selama MIN_SHOW_MS. Toast beraksi (mis. Urungkan)
   yang tersela toast biasa disimpan dan kembali setelahnya. Toast yang datang saat kartu sedang
   keluar menunggu kartu itu masuk ke lubang dulu.

   Gestur: geser kartu KE ATAS untuk menutupnya (ke arah lubang kamera tempat kartu menetes). Kartu
   mengikuti jari, lalu bila sudah cukup jauh atau cukup cepat ia menyusut jadi tetesan dan tertarik ke
   lubang, animasi yang sama dengan tutup otomatis tetapi dimulai dari posisi jari; kalau tidak, kembali
   ke tempatnya. Selama digeser timernya berhenti (alasan jeda 'press'). Ketukan biasa dan tombol aksi
   tidak terpengaruh: jari baru "mengambil" kartu setelah bergeser > SWIPE_START px ke atas. */
const TONE = {
  success: { icon: 'check', sr: '' },
  error: { icon: 'alert', sr: 'Galat. ' },
  warning: { icon: 'alert', sr: 'Peringatan. ' },
  info: { icon: 'info', sr: '' },
}

/* Tebakan ilustrasi dari isi pesan, hanya untuk sukses dan info; urutannya penting (yang pertama
   cocok menang: "Dihapus, akan dikirim saat online" jadi tempat sampah, bukan awan). Galat dan
   peringatan selalu memakai tanda serunya sendiri. */
const ILLU = [
  [/dihapus/i, 'trash'],
  [/disalin/i, 'copy'],
  [/diekspor|diunduh/i, 'upload'],
  [/diimpor/i, 'download'],
  [/cadangan|dipulihkan|online|internet/i, 'cloud'],
  [/\bPIN\b|kunci/i, 'lock'],
  [/gajian|tanggal/i, 'av-calendar'],
  [/tertaut|akun google/i, 'av-verified'],
  [/tabungan|tujuan|bergabung/i, 'av-piggy'],
  [/disesuaikan/i, 'av-wallet'],
  [/lunas|pelunasan|penarikan|saldo|tagihan/i, 'av-coins'],
  [/avara ai/i, 'ai'],
]

/* Jenis aksi: urutannya penting ("Dihapus dan saldo dikembalikan" adalah hapus). Pesan berisi "belum"
   bukan kabar aksi ("Cadangan hari ini belum dibuat"). "Tersimpan" polos sengaja tanpa jenis. */
const ACT = [
  ['delete', /dihapus|dibuang|anggota dikeluarkan/i, 'trash'],
  ['restore', /dikembalikan|dipulihkan|dibatalkan/i, 'rotate'],
  ['archive', /diarsipkan|disembunyikan/i, 'archive'],
  ['add', /ditambahkan|dibuat|bergabung|diimpor|dicatat/i, 'plus'],
  ['edit', /diperbarui|diubah|perubahan|dipindah|dilepas|dijadikan|digabung|dijeda|diaktifkan|dialihkan|dilewati|ditandai|dihitung lagi|disesuaikan|disimpan$/i, 'av-pencil'],
]

export function actOf(type, message, act) {
  if (type !== 'success' && type !== 'info') return null
  if (act) return ACT.find((a) => a[0] === act) ? act : null
  if (/belum|gagal/i.test(message)) return null
  return ACT.find(([, re]) => re.test(message))?.[0] ?? null
}

/* Ikon yang ditampilkan: `{ name, illu }`. `illu` = ilustrasi kejadian (bukan ikon bawaan jenisnya). */
function pickIcon(type, message, icon, act) {
  const tone = TONE[type] ?? TONE.info
  if (icon) return { name: icon, illu: true }
  if (icon !== false && (type === 'success' || type === 'info')) {
    const actIcon = ACT.find((a) => a[0] === act)?.[2]
    /* Hapus, arsip, dan pulihkan selalu memakai ikon aksinya; tambah dan ubah mengalah pada ilustrasi kejadian. */
    if (actIcon && act !== 'add' && act !== 'edit') return { name: actIcon, illu: false }
    const hit = ILLU.find(([re]) => re.test(message))
    if (hit) return { name: hit[1], illu: true }
    if (actIcon) return { name: actIcon, illu: false }
  }
  return { name: tone.icon, illu: false }
}

/* Selaras dengan `toast-drip-out` (.65 s) lalu `snack-halo-out` (mulai .5 s, lama .46 s) di snackbar.css. */
const EXIT_MS = 980
/* Kartu dianggap sudah mendarat sesudah ini; sebelumnya isi diganti tanpa animasi ulang. */
const LANDED_MS = 1200
/* Lama minimal sebuah pesan terlihat sebelum boleh ditimpa pesan lain. */
const MIN_SHOW_MS = 1500
/* Geser tutup: jarak (px) sebelum jari dianggap menyeret, jarak minimal untuk menutup, dan
   kecepatan (px/ms) yang menutup walau jaraknya pendek. */
const SWIPE_START = 6
const SWIPE_CLOSE = 36
const SWIPE_FLICK = 0.45
const MIN_MS = 1600
const MAX_MS = 10000

/* Kepekatan kartu saat ditarik ke atas sejauh `dy` px (<= 0). Dipakai saat menyeret dan sebagai titik awal
   animasi keluar, supaya tidak ada lonjakan. */
const fadeAt = (dy) => Math.max(0.35, 1 + Math.min(0, dy) / 160)

const clampDuration = (ms) => {
  const n = Number(ms)
  if (!Number.isFinite(n)) return 4000
  return Math.min(Math.max(n, MIN_MS), MAX_MS)
}

/* Kunci dedupe: `opts.id` bila pemanggil memberi satu, kalau tidak jenis+pesan.
   Toast berkunci sama MENGGANTI kartu yang ada, naik ke urutan teratas, dan
   timernya mulai lagi dari durasi penuh — bukan menambah kartu kedua. */
const keyOf = (d) => (d.id ? String(d.id) : `${d.type}|${d.message}`)

/* Buka tautan aksi toast (`action.href`) di luar aplikasi. Di APK lewat browser HP karena WebView
   tidak selalu membuka tab baru; di web cukup tab baru. */
function openLink(url) {
  try {
    if (Capacitor.isNativePlatform()) { Browser.open({ url }).catch(() => {}); return }
  } catch { /* jatuh ke window.open */ }
  try { window.open(url, '_blank', 'noopener,noreferrer') } catch { /* diabaikan */ }
}

export default function Toaster() {
  const [item, setItem] = useState(null)
  /* Salinan sinkron `item`, supaya keputusan saat toast beruntun tidak memakai state basi. */
  const live = useRef(null)
  const timer = useRef({ n: 0, left: 0, started: 0, handle: null })
  /* Alasan jeda ('hover' | 'focus' | 'press'); timer jalan lagi saat alasan terakhir dilepas. */
  const holds = useRef(new Set())
  const exit = useRef(null)
  const pending = useRef(null)
  const wait = useRef(null)
  const parked = useRef(null)
  const nonce = useRef(0)

  const commit = (next) => { live.current = next; setItem(next) }

  /* Tampilkan toast: kartu baru menetes dari lubang, kartu yang sudah ada diganti di tempat. */
  const show = (d) => {
    const cur = live.current
    const n = (nonce.current += 1)
    if (!cur) {
      holds.current.clear()
      commit({ ...d, n, v: n, slot: n, born: Date.now(), since: Date.now(), dust: 0, swapped: false, paused: false, leaving: false })
      return
    }
    const same = cur.key === d.key
    const landed = Date.now() - cur.born > LANDED_MS
    if (!same && cur.action && !cur.used && !d.action) {
      const t = timer.current
      parked.current = { ...cur, duration: clampDuration(t.left - (t.handle ? Date.now() - t.started : 0)) }
    } else if (d.action || parked.current?.key === d.key) {
      parked.current = null
    }
    const dusted = !same && snapDebu(document.querySelector('.snack-host .snack'))
    commit({
      ...d, n, slot: cur.slot, born: cur.born,
      since: same ? cur.since : Date.now(),
      dust: dusted ? n : cur.dust,
      v: landed ? n : cur.v,
      swapped: landed || cur.swapped,
      paused: holds.current.size > 0,
      leaving: false,
    })
  }

  /* `how`: 'swipe' bila ditutup dengan geseran: animasi tetes keluar yang sama, tetapi mulai dari posisi jari (`offset`). */
  const dismiss = (key, how = 'drip', offset = 0) => {
    const cur = live.current
    if (!cur || cur.key !== key || cur.leaving) return
    /* Ada pesan yang menunggu giliran: tampilkan sekarang, kecuali kartu memang digeser tutup. */
    if (wait.current && how !== 'swipe') { flush(); return }
    clearTimeout(wait.current)
    wait.current = null
    const back = parked.current
    parked.current = null
    if (back && how !== 'swipe') { show(back); return }
    commit({ ...cur, leaving: how === 'swipe' ? 'swipe' : true, offset, paused: true })
    exit.current = setTimeout(() => {
      exit.current = null
      commit(null)
      const next = pending.current
      pending.current = null
      if (next) show(next)
    }, EXIT_MS)
  }

  const flush = () => {
    clearTimeout(wait.current)
    wait.current = null
    const next = pending.current
    pending.current = null
    if (next) show(next)
  }

  useEffect(() => {
    const on = (e) => {
      const d = e.detail ?? {}
      const type = d.type || 'info'
      const message = String(d.message ?? '')
      const next = {
        key: keyOf({ type, message, id: d.id }),
        type,
        message,
        action: d.action,
        icon: d.icon,
        act: actOf(type, message, d.act),
        duration: clampDuration(d.duration),
      }
      const cur = live.current
      const early = cur && cur.key !== next.key ? MIN_SHOW_MS - (Date.now() - cur.since) : 0
      if (cur?.leaving) pending.current = next
      else if (early > 0) {
        /* Yang terbaru menang bila beberapa datang selagi menunggu. */
        pending.current = next
        clearTimeout(wait.current)
        wait.current = setTimeout(flush, early)
      } else {
        clearTimeout(wait.current)
        wait.current = null
        pending.current = null
        show(next)
      }
      if (d.sfx !== false) playSfx(d.sfx || type)
    }
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])

  useEffect(() => {
    const t = timer.current
    if (t.handle) {
      clearTimeout(t.handle)
      t.handle = null
      t.left = Math.max(0, t.left - (Date.now() - t.started))
    }
    if (!item || item.leaving) return
    if (t.n !== item.n) { t.n = item.n; t.left = item.duration }
    if (item.paused) return
    t.started = Date.now()
    t.handle = setTimeout(() => dismiss(item.key), Math.max(60, t.left))
  }, [item?.n, item?.paused, item?.leaving])

  /* Buang semua timer saat Toaster dilepas (reload, StrictMode, logout). */
  useEffect(() => () => {
    clearTimeout(timer.current.handle)
    timer.current.handle = null
    clearTimeout(exit.current)
    clearTimeout(wait.current)
  }, [])

  const setHold = (key, reason, on) => {
    if (on) holds.current.add(reason)
    else holds.current.delete(reason)
    const cur = live.current
    const paused = holds.current.size > 0
    if (!cur || cur.key !== key || cur.leaving || cur.paused === paused) return
    commit({ ...cur, paused })
  }

  /* Aksi sudah dipakai: jangan disimpan lagi bila `run` langsung memunculkan toast lain. */
  const consume = () => { if (live.current) live.current.used = true }

  return (
    <>
      <div role="region" aria-label="Notifikasi" className="snack-host">
        {item && <Snack key={item.slot} t={item} dismiss={dismiss} setHold={setHold} consume={consume} />}
      </div>
      {item && (
        <span
          key={`${item.slot}-${item.leaving ? 'out' : 'in'}`}
          aria-hidden="true"
          className="snack-halo"
          data-toast={item.type}
          data-act={item.act || undefined}
          data-phase={item.leaving ? 'out' : 'in'}
        />
      )}
    </>
  )
}

/* Satu snackbar. Pesan panjang tanpa aksi mendapat "Tutup", supaya masih bisa
   disingkirkan: panjang (> LONG_CHARS huruf, yang dengan tombol itu jadi dua
   baris di HP) atau terukur melipat >= 2 baris. Pengukuran sekali sebelum
   digambar (useLayoutEffect), jadi tombolnya tidak muncul belakangan. */
const LONG_CHARS = 40

function Snack({ t, dismiss, setHold, consume }) {
  const msg = useRef(null)
  const card = useRef(null)
  /* Geseran yang sedang berjalan: { id, y0, t0, dy, grab }. `grab` baru benar setelah jari naik > SWIPE_START. */
  const drag = useRef(null)
  const [wrapFor, setWrapFor] = useState(null)
  const wrap = t.message.length > LONG_CHARS || wrapFor === t.message
  useLayoutEffect(() => {
    const el = msg.current
    if (el && el.scrollHeight > 30) setWrapFor(t.message)
  }, [t.message])

  /* Pesan sama: kartu berdenyut. Pesan lain: muncul di tempat debu kartu lama. */
  const first = useRef(t.n)
  useLayoutEffect(() => {
    const root = document.documentElement
    if (t.n === first.current || root.dataset.gerak === 'mati') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const fast = root.dataset.gerak === 'halus'
    if (t.dust === t.n) {
      card.current?.animate?.(
        [{ opacity: 0, scale: '.9' }, { opacity: 0, scale: '.9', offset: 0.4 }, { opacity: 1, scale: '1.03', offset: 0.8 }, { opacity: 1, scale: '1' }],
        { duration: fast ? 420 : 560, easing: 'ease-out' },
      )
    } else {
      card.current?.animate?.(
        [{ scale: '1' }, { scale: '.9 .86', offset: 0.25 }, { scale: '1.04 1.03', offset: 0.65 }, { scale: '1' }],
        { duration: fast ? 225 : 300, easing: 'ease-out' },
      )
    }
  }, [t.n])

  const tone = TONE[t.type] ?? TONE.info
  const pic = pickIcon(t.type, t.message, t.icon, t.act)
  const action = t.action ?? (wrap ? { label: 'Tutup', run: () => {} } : null)
  const burst = Boolean(t.act) || t.type === 'success'
  const undo = action?.label === 'Urungkan'

  const move = (dy) => {
    const el = card.current
    if (!el) return
    /* Ke atas mengikuti jari; ke bawah ditahan seperti karet (maks. 10 px). */
    const y = dy < 0 ? dy : Math.min(10, dy * 0.25)
    el.style.transform = `translateY(${y}px)`
    el.style.opacity = String(fadeAt(dy))
  }
  const rest = () => {
    const el = card.current
    if (!el) return
    el.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1), opacity .2s ease-out'
    el.style.transform = ''
    el.style.opacity = ''
    setTimeout(() => { if (card.current) card.current.style.transition = '' }, 220)
  }
  const onDown = (e) => {
    setHold(t.key, 'press', true)
    if (t.leaving || (e.pointerType === 'mouse' && e.button !== 0)) return
    drag.current = { id: e.pointerId, y0: e.clientY, t0: e.timeStamp, dy: 0, grab: false }
  }
  const onMove = (e) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    d.dy = e.clientY - d.y0
    if (!d.grab) {
      if (d.dy > -SWIPE_START) return
      d.grab = true
      /* Tangkap penunjuk baru sekarang: bila ditangkap sejak jari turun, ketukan pada tombol aksi
         tidak akan sampai ke tombolnya. */
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* penunjuk sudah lepas */ }
      card.current.style.transition = 'none'
    }
    move(d.dy)
  }
  const onUp = (e) => {
    setHold(t.key, 'press', false)
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.grab) return
    const ms = Math.max(1, e.timeStamp - d.t0)
    if (d.dy <= -SWIPE_CLOSE || (d.dy < -SWIPE_START * 2 && -d.dy / ms >= SWIPE_FLICK)) {
      dismiss(t.key, 'swipe', Math.min(0, d.dy))
    } else {
      rest()
    }
  }
  const onCancel = () => {
    setHold(t.key, 'press', false)
    const d = drag.current
    drag.current = null
    if (d?.grab) rest()
  }

  return (
    <div
      ref={card}
      data-toast={t.type}
      data-act={t.act || undefined}
      data-paused={t.paused ? '' : undefined}
      data-toast-key={t.key}
      data-swapped={t.swapped ? '' : undefined}
      role={t.type === 'error' ? 'alert' : 'status'}
      aria-atomic="true"
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHold(t.key, 'hover', true) }}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'mouse') return
        setHold(t.key, 'hover', false)
        setHold(t.key, 'press', false)
      }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onCancel}
      onFocusCapture={() => setHold(t.key, 'focus', true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setHold(t.key, 'focus', false)
      }}
      className={'snack pointer-events-auto flex min-h-14 w-fit max-w-full self-center items-center gap-3 rounded-[28px] py-3 pl-[11px] '
        + (action ? 'pr-2 ' : 'pr-5 ')
        + (t.leaving === 'swipe' ? 'anim-toast-swipe' : t.leaving ? 'anim-toast-out' : 'anim-toast')}
      style={{
        /* Geseran vertikal di kartu milik kartu, bukan halaman (kalau tidak, browser membatalkan gestur). */
        touchAction: 'none',
        ...(t.leaving === 'swipe' ? { '--sw': `${t.offset ?? 0}px`, '--so': String(fadeAt(t.offset ?? 0)) } : null),
      }}
    >
      <span key={`sheen-${t.v}`} className="snack-sheen" aria-hidden="true" />
      <span key={`ic-${t.v}`} aria-hidden="true" className="snack-ic">
        <svg key={t.n} className="snack-timer" viewBox="0 0 42 42" style={{ '--snack-life': `${t.duration}ms` }}>
          <circle cx="21" cy="21" r="19.5" pathLength="100" />
        </svg>
        {burst && (
          <span className="snack-burst">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <i key={i} style={{ '--a': `${i * 45 + 12}deg`, '--far': i % 2 ? '25px' : '31px' }} />)}
          </span>
        )}
        <span className="snack-ic-in">
          <span className="snack-glyph">
          {pic.name === 'check' && !pic.illu
            ? (
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path className="snack-check" d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            )
            : <Icon name={pic.name} size={18} />}
          </span>
        </span>
        {pic.illu && t.type === 'success' && (
          <span className="snack-badge">
            <svg viewBox="0 0 24 24" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
        )}
      </span>
      <div key={`msg-${t.v}`} ref={msg} className="min-w-0 flex-1 break-words text-[14px] font-medium leading-5">
        {tone.sr && <span className="sr-only">{tone.sr}</span>}
        {t.message}
      </div>
      {action && (action.href ? (
        <a
          key={`act-${t.v}`}
          href={action.href}
          target="_blank"
          rel="noopener noreferrer"
          data-toast-action=""
          className="snack-action -my-1.5 inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full px-3 text-[14px] font-semibold no-underline"
          onClick={(e) => {
            e.preventDefault()
            consume()
            if (action.run) action.run()
            else openLink(action.href)
            dismiss(t.key)
          }}
        >
          {action.label}
        </a>
      ) : (
        <button
          key={`act-${t.v}`}
          type="button"
          data-toast-action=""
          className="snack-action -my-1.5 inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-[14px] font-semibold"
          onClick={() => { consume(); action.run(); dismiss(t.key) }}
        >
          {undo && <Icon name="rotate" size={14} className="snack-undo" />}
          {action.label}
        </button>
      ))}
    </div>
  )
}
