import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { EVENT } from '../../lib/view/toast'
import { playSfx } from '../../lib/view/sfx'
import Icon from './Icon'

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
   peringatan bergoyang. Semuanya mati bersama `.anim-toast` saat gerak dikurangi.

   Warna dari token `--snack-*` (index.css): gelap di mode terang, TERANG di mode
   gelap (permukaan terbalik, seperti Material 3).

   Letaknya di ATAS, tengah layar, tepat di bawah lubang kamera depan. Toast baru "menetes" dari
   lubang itu (titik → tetesan menggantung → jatuh → melebar jadi pil) dan saat hilang menyusut
   jadi tetesan lalu tertarik kembali ke lubang. Animasinya murni CSS (`.anim-toast`,
   `.anim-toast-out`, `clip-path` + `translateY`); posisi lubang diatur token `--snack-cam` di
   index.css. Kartu terbaru di paling atas, kartu lama turun satu tingkat.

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
  [/diekspor|diunduh/i, 'download'],
  [/diimpor/i, 'upload'],
  [/cadangan|dipulihkan|online|internet/i, 'cloud'],
  [/\bPIN\b|kunci/i, 'lock'],
  [/gajian|tanggal/i, 'calendar'],
  [/tertaut|akun google/i, 'shield-halved'],
  [/tabungan|bergabung/i, 'piggy-bank'],
  [/disesuaikan/i, 'wallet'],
  [/lunas|pelunasan|penarikan|saldo|tagihan/i, 'coins'],
  [/avara ai/i, 'ai'],
]

/* Ikon yang ditampilkan: `{ name, illu }`. `illu` = ilustrasi kejadian (bukan ikon bawaan jenisnya). */
function pickIcon(type, message, icon) {
  const tone = TONE[type] ?? TONE.info
  if (icon) return { name: icon, illu: true }
  if (icon !== false && (type === 'success' || type === 'info')) {
    const hit = ILLU.find(([re]) => re.test(message))
    if (hit) return { name: hit[1], illu: true }
  }
  return { name: tone.icon, illu: false }
}

const MAX = 2
/* Selaras dengan `toast-drip-out` (.44 s) di index.css, ditambah sedikit ekor. Dipakai juga oleh geseran. */
const EXIT_MS = 460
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

export default function Toaster() {
  const [items, setItems] = useState([])

  /* Timer per kunci. `left` = sisa ms saat terakhir berhenti, `started` = waktu
     timer (re)mulai, `n` = nomor kedatangan (pembeda saat kartu diganti). */
  const timers = useRef(new Map())
  /* Alasan jeda per kunci ('hover' | 'focus' | 'press'). Timer berhenti hanya
     ketika himpunan ini berubah dari kosong ke berisi, dan baru jalan lagi saat
     alasan terakhir dilepas — hover lalu fokus tidak saling membatalkan. */
  const holds = useRef(new Map())
  const exits = useRef(new Map())
  const leaving = useRef(new Set())
  const nonce = useRef(0)

  /* `how`: 'swipe' bila ditutup dengan geseran: animasi tetes keluar yang sama, tetapi mulai dari posisi jari (`offset`). */
  const dismiss = (key, how = 'drip', offset = 0) => {
    if (leaving.current.has(key)) return
    leaving.current.add(key)
    const t = timers.current.get(key)
    if (t?.handle) { clearTimeout(t.handle); t.handle = null }
    holds.current.delete(key)
    setItems((l) => l.map((x) => (x.key === key ? { ...x, leaving: how === 'swipe' ? 'swipe' : true, offset, paused: true } : x)))
    exits.current.set(key, setTimeout(() => {
      exits.current.delete(key)
      leaving.current.delete(key)
      setItems((l) => l.filter((x) => x.key !== key))
    }, EXIT_MS))
  }

  useEffect(() => {
    const on = (e) => {
      const d = e.detail ?? {}
      const type = d.type || 'info'
      const message = String(d.message ?? '')
      const key = keyOf({ type, message, id: d.id })

      /* Kartu yang sama sedang menghilang? Batalkan keluarnya, lalu ganti. */
      const exit = exits.current.get(key)
      if (exit) { clearTimeout(exit); exits.current.delete(key) }
      leaving.current.delete(key)

      nonce.current += 1
      const item = {
        key,
        type,
        message,
        action: d.action,
        icon: d.icon,
        duration: clampDuration(d.duration),
        n: nonce.current,
        paused: false,
        leaving: false,
      }
      setItems((l) => [item, ...l.filter((x) => x.key !== key && !x.leaving)].slice(0, MAX))
      playSfx(type)
    }
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])

  /* Satu penjaga untuk semua jalur: kartu masuk, diganti, dibuang, dijeda, atau
     dilanjutkan. Dijalankan ulang aman — timer yang masih berjalan dibiarkan. */
  useEffect(() => {
    const alive = new Set(items.map((x) => x.key))

    for (const item of items) {
      if (item.leaving) continue
      let t = timers.current.get(item.key)

      if (!t || t.n !== item.n) {
        if (t?.handle) clearTimeout(t.handle)
        t = { n: item.n, left: item.duration, started: 0, handle: null }
        timers.current.set(item.key, t)
      }

      if (item.paused) {
        if (t.handle) {
          clearTimeout(t.handle)
          t.handle = null
          t.left = Math.max(0, t.left - (Date.now() - t.started))
        }
        continue
      }
      if (!t.handle) {
        t.started = Date.now()
        t.handle = setTimeout(() => dismiss(item.key), Math.max(60, t.left))
      }
    }

    for (const [key, t] of timers.current) {
      if (alive.has(key)) continue
      if (t.handle) clearTimeout(t.handle)
      timers.current.delete(key)
      holds.current.delete(key)
    }
  }, [items])

  /* Buang semua timer saat Toaster dilepas (reload, StrictMode, logout). */
  useEffect(() => () => {
    for (const t of timers.current.values()) if (t.handle) clearTimeout(t.handle)
    for (const h of exits.current.values()) clearTimeout(h)
    timers.current.clear()
    exits.current.clear()
    holds.current.clear()
    leaving.current.clear()
  }, [])

  const setHold = (key, reason, on) => {
    const set = holds.current.get(key) ?? new Set()
    if (on) set.add(reason)
    else set.delete(reason)
    holds.current.set(key, set)
    const paused = set.size > 0
    setItems((l) => {
      let changed = false
      const next = l.map((x) => {
        if (x.key !== key || x.leaving || x.paused === paused) return x
        changed = true
        return { ...x, paused }
      })
      return changed ? next : l
    })
  }

  return (
    <div role="region" aria-label="Notifikasi" className="snack-host">
      {items.map((t) => (
        <Snack key={t.key + '#' + t.n} t={t} dismiss={dismiss} setHold={setHold} />
      ))}
    </div>
  )
}

/* Satu snackbar. Pesan panjang tanpa aksi mendapat "Tutup", supaya masih bisa
   disingkirkan: panjang (> LONG_CHARS huruf, yang dengan tombol itu jadi dua
   baris di HP) atau terukur melipat >= 2 baris. Pengukuran sekali sebelum
   digambar (useLayoutEffect), jadi tombolnya tidak muncul belakangan. */
const LONG_CHARS = 40

function Snack({ t, dismiss, setHold }) {
  const msg = useRef(null)
  const card = useRef(null)
  /* Geseran yang sedang berjalan: { id, y0, t0, dy, grab }. `grab` baru benar setelah jari naik > SWIPE_START. */
  const drag = useRef(null)
  const [wrap, setWrap] = useState(t.message.length > LONG_CHARS)
  useLayoutEffect(() => {
    const el = msg.current
    if (el && el.scrollHeight > 30) setWrap(true)
  }, [])

  const tone = TONE[t.type] ?? TONE.info
  const pic = pickIcon(t.type, t.message, t.icon)
  const action = t.action ?? (wrap ? { label: 'Tutup', run: () => {} } : null)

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
      data-toast-key={t.key}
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
      <span aria-hidden="true" className="snack-ic">
        <span className="snack-ic-in">
          {pic.name === 'check' && !pic.illu
            ? (
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path className="snack-check" d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            )
            : <Icon name={pic.name} size={18} />}
        </span>
        {pic.illu && t.type === 'success' && (
          <span className="snack-badge">
            <svg viewBox="0 0 24 24" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
        )}
      </span>
      <div ref={msg} className="min-w-0 flex-1 break-words text-[14px] font-medium leading-5">
        {tone.sr && <span className="sr-only">{tone.sr}</span>}
        {t.message}
      </div>
      {action && (
        <button
          type="button"
          data-toast-action=""
          className="snack-action -my-1.5 inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-full px-3 text-[14px] font-semibold"
          onClick={() => { action.run(); dismiss(t.key) }}
        >
          {action.label}
        </button>
      )}
    </div>
  )
}
