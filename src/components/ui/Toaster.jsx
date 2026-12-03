import { useEffect, useRef, useState } from 'react'
import { EVENT } from '../../lib/view/toast'
import { playSfx } from '../../lib/view/sfx'
import Icon from './Icon'

/* Tampilan netral: satu permukaan, satu garis, satu warna per jenis. Tidak ada
   blok warna pekat — jenis toast hanya mewarnai ikon di chip lembut dan garis
   progres. Kelas `.toast-tone-*` menyediakan `--toast-tone` / `--toast-soft`
   dari token tema (lihat index.css), jadi mode gelap ikut tanpa hex baru. */
const STYLE = {
  success: { icon: 'check', tone: 'toast-tone-ok' },
  error: { icon: 'alert', tone: 'toast-tone-bad' },
  warning: { icon: 'alert', tone: 'toast-tone-warn' },
  info: { icon: 'info', tone: 'toast-tone-info' },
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

  return (
    <div
      role="region"
      aria-label="Notifikasi"
      className="pointer-events-none fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[60] flex flex-col gap-2 sm:left-auto sm:right-4 sm:top-[max(1rem,env(safe-area-inset-top))] sm:w-[360px]"
    >
      {items.map((t) => {
        const s = STYLE[t.type] ?? STYLE.info
        return (
          <div
            key={t.key + '#' + t.n}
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
            className={'surface pointer-events-auto relative w-full overflow-hidden rounded-[18px] border border-line shadow-[var(--shadow)] '
              + s.tone + ' '
              + (t.leaving ? 'anim-toast-out' : 'anim-toast')}
          >
            <div className="flex items-start gap-2.5 px-3 py-2.5">
              <span className="toast-chip mt-px grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full">
                <Icon name={s.icon} size={15} />
              </span>
              <div className="min-w-0 flex-1 pt-[5px] text-[13px] leading-snug">
                <div className="break-words">{t.message}</div>
                {t.action && (
                  <button
                    data-toast-action=""
                    className="mt-1 cursor-pointer text-[13px] font-semibold text-brand-600 underline underline-offset-2"
                    onClick={() => { t.action.run(); dismiss(t.key) }}
                  >
                    {t.action.label}
                  </button>
                )}
              </div>
              {/* Ikonnya kecil, area tekan 44 px: jempol di HP butuh itu. */}
              <button
                aria-label="Tutup"
                className="-my-1 -mr-1.5 grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted"
                onClick={() => dismiss(t.key)}
              >
                <Icon name="x" size={16} />
              </button>
            </div>
            <div className="toast-track h-0.5 w-full" aria-hidden="true">
              <div
                className="toast-bar toast-fill h-full"
                style={{
                  animationDuration: t.duration + 'ms',
                  animationPlayState: t.paused ? 'paused' : 'running',
                }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}
