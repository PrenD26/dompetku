import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { EVENT } from '../../lib/view/toast'
import { playSfx } from '../../lib/view/sfx'
import { readSnackBottom } from '../../lib/view/snackAnchor'

/* Snackbar gaya Material 3 / One UI: pil gelap setinggi 56 px, satu baris teks,
   satu aksi teks di kanan (area ketuk 44 px). Tidak ada ikon per jenis, garis
   progres, atau tombol X; pesan hilang sendiri. Jenis hanya terbaca dari titik
   kecil di kiri teks: merah untuk galat, kuning untuk peringatan. Sukses dan info
   netral. Pesan panjang tanpa aksi (dua baris) diberi "Tutup".

   Warna dari token `--snack-*` (index.css): gelap di mode terang, TERANG di mode
   gelap (permukaan terbalik, seperti Material 3).

   Letaknya di bawah: 12 px di atas dock di Beranda, dan di atas baris tombol
   Simpan di panel Catat. Lihat `lib/view/snackAnchor.js`. */
const DOT = {
  error: { cls: 'snack-dot-bad', sr: 'Galat. ' },
  warning: { cls: 'snack-dot-warn', sr: 'Peringatan. ' },
}

const MAX = 2
const EXIT_MS = 200
const MIN_MS = 1600
const MAX_MS = 10000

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

  const dismiss = (key) => {
    if (leaving.current.has(key)) return
    leaving.current.add(key)
    const t = timers.current.get(key)
    if (t?.handle) { clearTimeout(t.handle); t.handle = null }
    holds.current.delete(key)
    setItems((l) => l.map((x) => (x.key === key ? { ...x, leaving: true, paused: true } : x)))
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

  /* Letak: `bottom` host diatur langsung ke DOM (bukan state), supaya mengukur
     ulang tidak merender ulang kartu. Kartu pertama langsung duduk di tempatnya
     (tanpa transisi); selama kartu masih tampil dan layar berubah (panel Catat
     dibuka, keyboard naik, layar diputar) host meluncur ke tempat barunya. */
  const host = useRef(null)
  const shown = useRef(false)
  const place = useCallback((glide) => {
    const el = host.current
    if (!el) return
    const px = readSnackBottom()
    el.style.transition = glide ? '' : 'none'
    el.style.bottom = px == null ? '' : px + 'px'
  }, [])

  const hasItems = items.length > 0
  useLayoutEffect(() => {
    if (!hasItems) { shown.current = false; return }
    place(shown.current)
    shown.current = true
  }, [hasItems, items.length, place])

  /* Selama ada kartu: ukur ulang saat DOM berganti (panel dibuka/ditutup), layar
     berubah ukuran, atau keyboard naik. Sekali lagi 320 ms setelah kartu datang,
     karena panel yang sedang naik belum sampai di tempat akhirnya. */
  useEffect(() => {
    if (!hasItems) return undefined
    let raf = 0
    const again = () => {
      if (raf) return
      raf = requestAnimationFrame(() => { raf = 0; place(true) })
    }
    const mo = new MutationObserver(again)
    mo.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('resize', again)
    const vv = window.visualViewport
    vv?.addEventListener('resize', again)
    vv?.addEventListener('scroll', again)
    const late = setTimeout(again, 320)
    return () => {
      mo.disconnect()
      window.removeEventListener('resize', again)
      vv?.removeEventListener('resize', again)
      vv?.removeEventListener('scroll', again)
      clearTimeout(late)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [hasItems, place])

  return (
    <div ref={host} role="region" aria-label="Notifikasi" className="snack-host">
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
  const [wrap, setWrap] = useState(t.message.length > LONG_CHARS)
  useLayoutEffect(() => {
    const el = msg.current
    if (el && el.scrollHeight > 30) setWrap(true)
  }, [])

  const dot = DOT[t.type]
  const action = t.action ?? (wrap ? { label: 'Tutup', run: () => {} } : null)
  return (
    <div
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
      onPointerDown={() => setHold(t.key, 'press', true)}
      onPointerUp={() => setHold(t.key, 'press', false)}
      onPointerCancel={() => setHold(t.key, 'press', false)}
      onFocusCapture={() => setHold(t.key, 'focus', true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setHold(t.key, 'focus', false)
      }}
      className={'snack pointer-events-auto flex min-h-14 w-full items-center gap-3 rounded-[28px] py-3 pl-5 '
        + (action ? 'pr-2 ' : 'pr-5 ')
        + (t.leaving ? 'anim-toast-out' : 'anim-toast')}
    >
      {dot && <span aria-hidden="true" className={'snack-dot h-2 w-2 shrink-0 rounded-full ' + dot.cls} />}
      <div ref={msg} className="min-w-0 flex-1 break-words text-[14px] font-medium leading-5">
        {dot && <span className="sr-only">{dot.sr}</span>}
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
