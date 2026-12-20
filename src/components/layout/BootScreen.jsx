import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Logo from '../ui/Logo'
import { playSfx } from '../../lib/view/sfx'
import { lockScroll, unlockScroll } from '../../lib/view/scrolllock'
import { readBootInsight, renderBootInsights } from '../../lib/view/bootInsight'
import { effectiveGerak, gerakMs } from '../../lib/view/gerak'
import { maskedRupiah } from '../../lib/util/format'

/* Layar pembuka. Tugasnya: menutup celah antara mount dan data pertama, supaya angka
   "Rp 0" tidak pernah sempat terlihat, sambil memberi sesuatu yang berguna untuk dibaca.
   Penutupnya ada di sini — Dashboard hanya memberi tahu kapan datanya siap lewat prop
   `onReady` (diteruskan App sebagai `ready`).

   Tiga fase: berjalan → `done` (data siap: logo utuh, cincin berhenti, tile berdenyut, ±0,7 dtk) → `leaving`
   (isi membesar sambil memudar, ±0,5 dtk) → lepas. Perkenalan (logo tergambar, huruf jatuh) selesai dalam ±1,1 dtk dan tidak berulang, jadi `MIN_MS`
   cukup menunggunya tuntas; setelah itu aplikasi dibuka secepat datanya siap. Gerak ada di index.css (.boot-*), dan mati bila `prefers-reduced-motion`.

   Insight keuangan berasal dari ringkasan sesi terakhir di perangkat (lib/view/bootInsight.js),
   bukan dari server, karena saat ini data belum masuk. Tanpa ringkasan blok insight tidak ada.

   z-[80]: di atas dock/panel (50), toast (60), dan ConfirmHost (70); sengaja
   DI BAWAH layar kunci (100) supaya PIN tetap muncul lebih dulu. */
const MIN_MS = 1200          // intro (logo tergambar, nama, slogan) harus selesai
const MIN_INSIGHT_MS = 1900  // bila ada insight: cukup lama untuk membaca yang pertama
const MAX_MS = 6000          // jaringan menggantung: aplikasi tetap dibuka
const SWAP_MS = 2200         // pergantian insight
const CLOSE_MS = 700         // fase `done` (cincin menutup + denyut + centang)
const FADE_MS = 480          // sama dengan durasi .boot-leave
const STABLE_FRAMES = 6      // tata letak harus sama sekian frame berturut-turut sebelum intro mulai
const HOLD_MAX_MS = 450      // batas tahan; setelah ini intro mulai apa pun keadaannya

/* StrictMode me-mount efek dua kali di dev — suara pembuka tidak boleh dobel. */
let chimed = false

export default function BootScreen({ ready, userId, onLeave, onGone }) {
  const rootRef = useRef(null)
  /* Intro ditahan (`held`) sampai ukuran layar dan posisi isinya diam. Di APK jendela WebView masih
     menyesuaikan ukuran sesaat setelah dilukis pertama; tanpa tahanan, logo sudah muncul di tengah
     kotak yang lama lalu tergeser ±25 dp ke bawah. `t0` baru ada saat intro benar-benar mulai. */
  const [held, setHeld] = useState(true)
  const [t0, setT0] = useState(null)
  /* Penutup boot (cincin, pudar) adalah hiasan sekali jalan: dimatikan hanya di Mati
     (lewat CSS), jadi jeda JS-nya juga nol. Di Halus ia jalan dengan durasi dipangkas. */
  const [calm] = useState(() => effectiveGerak() === 'mati')
  const [done, setDone] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [gone, setGone] = useState(false)
  const [idx, setIdx] = useState(0)

  /* Dibaca sekali per pengguna. `userId` baru ada setelah sesi terbaca (beberapa ms pertama). */
  const insights = useMemo(
    () => renderBootInsights(readBootInsight(userId), new Date(), maskedRupiah),
    [userId],
  )
  const min = insights.length ? MIN_INSIGHT_MS : MIN_MS

  /* Bunyi pembuka sekali per peluncuran. Ikut sakelar "Suara sistem" di
     Profil (lib/sfx.js). Browser hanya mengizinkannya tanpa gestur kalau
     aplikasi terpasang di home screen; kalau diblokir, tetap senyap — tidak
     ada permintaan izin, tidak ada galat. */
  useEffect(() => {
    const el = rootRef.current
    if (!el) return undefined
    let raf = 0
    let done = false
    let last = ''
    let same = 0
    const release = () => {
      if (done) return
      done = true
      cancelAnimationFrame(raf)
      clearTimeout(cap)
      setT0(performance.now())
      setHeld(false)
    }
    /* Cadangan terpisah dari rAF: rAF berhenti bila halaman sedang tersembunyi. */
    const cap = setTimeout(release, HOLD_MAX_MS)
    const tick = () => {
      const r = el.getBoundingClientRect()
      const inner = el.querySelector('.boot-inner')?.getBoundingClientRect()
      const key = `${Math.round(r.top)}|${Math.round(r.height)}|${Math.round(inner?.top ?? 0)}|${window.innerHeight}`
      same = key === last ? same + 1 : 0
      last = key
      if (same >= STABLE_FRAMES) release()
      else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { done = true; cancelAnimationFrame(raf); clearTimeout(cap) }
  }, [])

  useEffect(() => {
    if (held || chimed) return
    chimed = true
    /* Suara tidak ikut pilihan Animasi: tetap berbunyi di Mati dan Halus. */
    playSfx('boot')
  }, [held])

  /* `ready` datang lebih awal dari `min` → tunggu sisanya; tidak pernah datang → MAX_MS. */
  useEffect(() => {
    if (done || t0 == null) return
    const wait = ready ? Math.max(0, min - (performance.now() - t0)) : MAX_MS
    const id = setTimeout(() => setDone(true), wait)
    return () => clearTimeout(id)
  }, [ready, done, min, t0])

  useEffect(() => {
    if (!done || leaving) return
    const id = setTimeout(() => setLeaving(true), calm ? 0 : gerakMs(CLOSE_MS))
    return () => clearTimeout(id)
  }, [done, leaving, calm])

  useEffect(() => {
    if (!leaving) return
    const id = setTimeout(() => setGone(true), calm ? 160 : gerakMs(FADE_MS))
    return () => clearTimeout(id)
  }, [leaving, calm])

  /* Insight bergantian selama menunggu; berhenti di yang sedang tampil saat data siap. */
  useEffect(() => {
    if (insights.length < 2 || done || calm) return
    const id = setInterval(() => setIdx((i) => (i + 1) % insights.length), SWAP_MS)
    return () => clearInterval(id)
  }, [insights.length, done, calm])

  /* Halaman di bawah overlay sudah ter-mount sejak awal (Dashboard atau
     halaman masuk). Kalau tingginya melebihi layar, dokumen jadi bisa digulir
     dan scrollbar klasik muncul DI SAMPING overlay — overlay tidak pernah
     menutupinya, dan karena lebarnya mengikuti viewport layout seluruh isi
     bergeser setengah lebar scrollbar. Kuncinya dilepas saat `gone`, bukan saat
     `leaving`: reflow akibat scrollbar yang kembali terjadi di frame yang sama
     dengan overlay dilepas, jadi yang terlihat langsung halaman yang sudah
     settle. */
  /* Layar pembuka mulai memudar: App memicu gerak masuk halaman (komponen naik
     dari bawah) SAAT ITU, bukan setelah overlay lepas. Selama memudar (±0,5 dtk)
     halaman di bawahnya terlihat lewat overlay yang makin bening; kalau geraknya
     baru mulai setelah lepas, isi yang sudah tampil utuh tiba-tiba menghilang dan
     naik lagi (lompatan). Dipasang sebelum dicat, jadi halaman sudah tersembunyi
     (opacity 0) sejak frame pertama overlay mulai bening. */
  useLayoutEffect(() => {
    if (leaving) onLeave?.()
  }, [leaving, onLeave])
  /* Jaring pengaman bila fase `leaving` terlewat. Memanggil ulang tidak berbahaya. */
  useLayoutEffect(() => {
    if (gone) onGone?.()
  }, [gone, onGone])

  useEffect(() => {
    if (gone) return
    lockScroll()
    return unlockScroll
  }, [gone])

  if (gone) return null

  const shown = insights.length ? idx % insights.length : 0

  return (
    <div ref={rootRef} role="status" aria-label="Membuka Avara" data-boot
         className={`${held ? 'boot-hold ' : ''}boot-root fixed inset-0 z-[80] grid place-items-center overflow-hidden ${insights.length ? 'boot-has-ins' : ''} ${done ? 'boot-done' : ''} ${leaving ? 'boot-leave' : ''}`}
         style={{ background: 'var(--base)' }}>
      {/* Pendar aksen yang tenang di belakang logo. */}
      <span aria-hidden="true" className="boot-glow" />

      <div className="boot-inner flex flex-col items-center">
        <div className="boot-mark relative h-[132px] w-[132px]">
          {/* Bingkai tipis di sekeliling tile dan tiga cincin yang melebar bergantian: penanda memuat,
              bukan persentase. Saat data siap cincin berhenti dan bingkai jadi penuh. */}
          <span aria-hidden="true" className="boot-halo" />
          {[0, 1, 2].map((i) => <span key={i} aria-hidden="true" className="boot-pulse" style={{ '--pi': i }} />)}
          <Logo size={132} crop draw className="boot-logo relative block" />
          {/* Data siap: centang hijau muncul di pojok tile. */}
          {done && (
            <svg aria-hidden="true" viewBox="0 0 34 34" className="bt-tick absolute -bottom-0.5 -right-0.5 h-[34px] w-[34px]">
              <circle cx="17" cy="17" r="15" fill="#1F8A5F" stroke="var(--base)" strokeWidth="3" />
              <path d="M10.5 17.5 L15 22 L23.5 12.5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </div>

        <span className="boot-word mt-9 flex text-[34px] font-extrabold tracking-tight" aria-hidden="true">
          {[...'Avara'].map((ch, i) => <span key={i} style={{ '--i': i }}>{ch}</span>)}
        </span>
        <span className="boot-tag boot-slogan mt-1 text-[14px] font-medium text-muted">Atur hari ini, tenang nanti</span>

        <span aria-hidden="true" className="boot-tag boot-status mt-8 flex h-5 items-center text-[13px] font-semibold"
              style={done ? { color: 'var(--pos)' } : { color: 'var(--bs)' }}>
          {done ? 'Siap, selamat datang!' : (
            <>Menyiapkan datamu<i className="bt-dot" style={{ marginLeft: 9 }} /><i className="bt-dot" style={{ animationDelay: '.15s' }} /><i className="bt-dot" style={{ animationDelay: '.3s' }} /></>
          )}
        </span>
        <span aria-hidden="true" className="boot-tag boot-bar mt-[14px]"><i /></span>
      </div>

      {insights.length > 0 && (
        <div className="boot-insight">
          <span className="block text-[11px] font-semibold uppercase tracking-[.08em]" style={{ color: 'var(--bs)' }}>
            Insight keuanganmu
          </span>
          <div className="boot-insbox">
            {insights.map((text, i) => (
              <span key={i} data-on={i === shown ? '' : undefined}
                    className="boot-ins absolute inset-x-0 top-0 text-[14px] font-medium leading-[1.45]">
                {text}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
