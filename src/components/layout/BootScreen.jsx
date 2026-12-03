import { useEffect, useState } from 'react'
import Logo from '../ui/Logo'
import { playSfx } from '../../lib/view/sfx'
import { lockScroll, unlockScroll } from '../../lib/view/scrolllock'

/* Layar pembuka. Tugasnya cuma satu: menutup celah antara mount dan data
   pertama, supaya angka "Rp 0" tidak pernah sempat terlihat. Karena itu
   penutupnya ada di sini — Dashboard hanya memberi tahu kapan datanya siap
   lewat prop `onReady`.

   z-[80]: di atas dock/panel (50), toast (60), dan ConfirmHost (70); sengaja
   DI BAWAH layar kunci (100) supaya PIN tetap muncul lebih dulu. */
const MIN_MS = 850   // intro ±800 ms (logo, nama, slogan) harus selesai; splash 120 ms terbaca sebagai kedip
const MAX_MS = 6000  // jaringan menggantung: aplikasi tetap dibuka
const FADE_MS = 160  // sama dengan durasi `.anim-fade-out`

/* StrictMode me-mount efek dua kali di dev — suara pembuka tidak boleh dobel. */
let chimed = false

export default function BootScreen({ ready }) {
  const [t0] = useState(() => performance.now())
  const [leaving, setLeaving] = useState(false)
  const [gone, setGone] = useState(false)

  /* Bunyi pembuka sekali per peluncuran. Ikut sakelar "Suara notifikasi" di
     Profil (lib/sfx.js). Browser hanya mengizinkannya tanpa gestur kalau
     aplikasi terpasang di home screen; kalau diblokir, tetap senyap — tidak
     ada permintaan izin, tidak ada galat. */
  useEffect(() => {
    if (chimed) return
    chimed = true
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    playSfx('boot')
  }, [])

  useEffect(() => {
    if (leaving) return
    /* `ready` datang lebih awal dari MIN_MS → tunggu sisanya; tidak pernah
       datang → MAX_MS. */
    const wait = ready ? Math.max(0, MIN_MS - (performance.now() - t0)) : MAX_MS
    const id = setTimeout(() => setLeaving(true), wait)
    return () => clearTimeout(id)
  }, [ready, leaving, t0])

  useEffect(() => {
    if (!leaving) return
    const id = setTimeout(() => setGone(true), FADE_MS)
    return () => clearTimeout(id)
  }, [leaving])

  /* Halaman di bawah overlay sudah ter-mount sejak awal (Dashboard atau
     halaman masuk). Kalau tingginya melebihi layar, dokumen jadi bisa digulir
     dan scrollbar klasik muncul DI SAMPING overlay — overlay tidak pernah
     menutupinya, dan karena lebarnya mengikuti viewport layout seluruh isi
     bergeser setengah lebar scrollbar. Kuncinya dilepas saat `gone`, bukan saat
     `leaving`: reflow akibat scrollbar yang kembali terjadi di frame yang sama
     dengan overlay dilepas, jadi yang terlihat langsung halaman yang sudah
     settle. */
  useEffect(() => {
    if (gone) return
    lockScroll()
    return unlockScroll
  }, [gone])

  if (gone) return null

  return (
    <div role="status" aria-label="Membuka Avara" data-boot
         className={`fixed inset-0 z-[80] grid place-items-center ${leaving ? 'anim-fade-out' : ''}`}
         style={{ background: 'var(--base)' }}>
      <div className={'flex flex-col items-center ' + (leaving ? 'anim-boot-leave' : '')}>
        {/* Halo: cincin aksen yang memuai lalu hilang di belakang logo. Warna
            dari token aksen, jadi ikut tema dan mode gelap. */}
        <div className="relative grid place-items-center">
          <span aria-hidden="true" className="anim-boot-halo absolute inset-[8%] rounded-card"
                style={{ background: 'var(--a200)' }} />
          <Logo size={88} className="anim-boot-pop relative drop-shadow-xl" />
        </div>
        <span className="anim-boot-rise mt-5 text-[26px] font-extrabold tracking-tight">Avara</span>
        <span className="anim-boot-rise mt-1.5 text-sm font-medium text-muted" style={{ animationDelay: '300ms' }}>
          Keuangan rapi, tabungan jelas
        </span>
        <span aria-hidden="true" className="anim-boot-rise mt-8 h-1 w-[92px] overflow-hidden rounded-full"
              style={{ background: 'var(--chip)', animationDelay: '380ms' }}>
          <span className="anim-boot-line block h-full w-1/3 rounded-full"
                style={{ background: 'linear-gradient(90deg, transparent, var(--a500) 25%, var(--a500) 75%, transparent)' }} />
        </span>
      </div>
    </div>
  )
}
