import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { TWEEN_CLOSE, dimFor, pullY, shouldDismiss, velocityOf } from '../../lib/view/motion'
import { reduced } from '../../lib/view/smooth'
import { gerakMs } from '../../lib/view/gerak'
import { lockScroll, unlockScroll } from '../../lib/view/scrolllock'
import { useEscape } from '../../lib/util/escape'
import { useFocusTrap } from '../../lib/view/focus'
import { revealField } from '../../lib/view/viewport'
import { useEdgeBounce } from '../../lib/view/edgeBounce'
import AnimatedHeight from './AnimatedHeight'

/* Kolom yang diketuk digulir ke area yang terlihat (di atas keyboard), hanya di
   dalam scroller panelnya — bukan lewat `scrollIntoView` yang menggeser visual
   viewport. Dijalankan lagi saat tinggi area terlihat berubah, karena keyboard
   baru selesai naik beberapa ratus ms setelah fokus. */
const FIELD = /^(INPUT|SELECT|TEXTAREA)$/
function useRevealFocus(ref) {
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    let t = 0
    const run = () => {
      const a = document.activeElement
      if (!a || !el.contains(a) || !FIELD.test(a.tagName)) return
      /* Kaki lembar yang menempel menutupi dasar area gulir; kolom harus muncul di atasnya. */
      /* Di lembar `penuh` dengan keyboard terbuka, kaki lembar ada di balik keyboard, jadi tak perlu ruang. */
      const hidden = el.dataset.penuh != null && parseInt(document.documentElement.style.getPropertyValue('--kb-h'), 10) > 0
      const foot = !hidden && a.closest('[role="dialog"]') === el ? el.querySelector('[data-sheet-foot]') : null
      revealField(a, 16, foot ? foot.offsetHeight + 8 : 16)
    }
    const later = (ms) => { clearTimeout(t); t = setTimeout(run, ms) }
    const onFocus = (e) => { if (FIELD.test(e.target.tagName)) later(280) }
    const vv = window.visualViewport
    const onVv = () => later(60)
    el.addEventListener('focusin', onFocus)
    vv?.addEventListener('resize', onVv)
    return () => {
      clearTimeout(t)
      el.removeEventListener('focusin', onFocus)
      vv?.removeEventListener('resize', onVv)
    }
  }, [ref])
}

/* Lembar `tetap`: jarak atas dan bawahnya dibekukan sejak lembar dibuka. Keduanya memakai safe-area, dan di
   sebagian HP safe-area bawah (bar navigasi) jadi 0 saat keyboard naik, sehingga lembar turun beberapa piksel.
   Dibaca ulang hanya bila lebar layar berubah (diputar). */
function usePinnedInsets(ref, active) {
  const [pin, setPin] = useState(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!active || pin || !el) return
    setPin({ marginBottom: getComputedStyle(el).marginBottom, paddingTop: getComputedStyle(el.parentElement).paddingTop })
  }, [ref, active, pin])
  useEffect(() => {
    if (!active) return undefined
    let width = window.innerWidth
    const onResize = () => {
      if (window.innerWidth === width) return
      width = window.innerWidth
      setPin(null)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [active])
  return pin
}

/* Dua bentuk panel, dirender sebagai komponen berbeda supaya hook fokus dan
   Escape hanya terpasang di lapisan yang benar-benar aktif. `label` dibacakan
   pembaca layar sebagai nama dialog; `onClose` membuat Escape menutup panel
   yang paling atas (lihat lib/escape.js).

   `smooth` (hanya lembar): tinggi lembar dianimasikan mengikuti isinya (`AnimatedHeight`), untuk lembar yang
   isinya berganti tinggi tanpa dilepas, mis. tab Buat baru / Gabung kode. Lembar menempel di bawah, jadi
   tumbuh ke atas dan menyusut ke bawah, bukan melompat. Jangan dipasangkan dengan `AnimatedHeight` lain di
   dalam isinya: dua animasi tinggi bertumpuk bergetar.

   `tetap` (hanya lembar): lembar tidak ikut mengecil saat keyboard naik; keyboard hanya menutupi bagian
   bawahnya (termasuk tombol simpan, yang tidak ikut naik), jadi tidak berkedip. `penuh` (bersama `tetap`):
   di HP tingginya selalu sama apa pun isinya, dan di bawah isinya diberi ruang gulir setinggi keyboard. */
export default function Modal({ children, closing = false, full = false, origin = null, originEl = null, label = 'Panel', onClose, wide = false, smooth = false, tetap = false, penuh = false }) {
  return full
    ? <FullModal closing={closing} origin={origin} originEl={originEl} label={label} onClose={onClose}>{children}</FullModal>
    : <SheetModal closing={closing} label={label} onClose={onClose} wide={wide} smooth={smooth} tetap={tetap} penuh={penuh}>{children}</SheetModal>
}

/* Posisi awal/akhir sembunyi untuk gerak naik/turun: setinggi layar, jadi sheet (juga kartu di
   tengah layar desktop) pasti sepenuhnya di luar layar. */
const farY = () => (typeof window === 'undefined' ? 800 : window.innerHeight)

/* Bentuk lembar untuk jarak `v` px dari posisi diam: turun + mengecil (transform-origin bawah),
   sama seperti gerak lamanya. WAAPI dipakai supaya transform dan opacity jalan di compositor,
   bukan ditulis Motion dari JS tiap frame — di WebView itu yang membuat lembar create/edit
   (form panjang) tersendat. */
const sheetFrame = (v, far) => ({
  transform: `translate3d(0, ${v}px, 0) scale(${1 - 0.28 * Math.min(Math.max(v / (far * 0.8), 0), 1)})`,
})
const DUR_SHEET_OPEN = gerakMs(520)
const DUR_SHEET_BACK = gerakMs(340)
const EASE_SHEET_OPEN = 'cubic-bezier(.22, 1, .36, 1)'
const EASE_SHEET_BACK = 'cubic-bezier(.22, 1.22, .36, 1)'
const EASE_SHEET_CLOSE = `cubic-bezier(${TWEEN_CLOSE.ease.join(',')})`

/* Panel lembar: naik dari bawah di HP, kartu di tengah layar desktop.

   Gerak: buka, tutup, dan kembalinya lembar memakai WAAPI (`transform` + `opacity` scrim)
   jadi berjalan di compositor. Posisi & gelap latar seirama lewat `sheetFrame`/`dimFor`.
   - Buka: dari luar layar (tanpa lonjakan di dasar layar) + membesar dari 0,72.
   - Tutup (prop `closing`, ditahan 320 ms oleh `useHeldPanel`): tween 300 ms dari posisi SAAT ITU, jadi
     lembar yang sedang ditarik langsung melanjutkan turun, bukan melompat ke awal.
   - Tarik pegangan ke bawah (HP): lembar mengikuti jari langsung lewat style; dilepas cukup jauh atau
     cukup cepat memanggil `onClose`, kalau tidak lembar kembali. Gestur hanya dari pegangan, bukan
     seluruh lembar, supaya gulir isi lembar dan pengetikan tidak terganggu. Tanpa `onClose` lembar
     tidak bisa ditarik (tidak ada cara menutupnya). Pemanggil yang menolak menutup (tidak mengubah
     `closing`) membuat lembar kembali sendiri. Pointer events ditulis langsung, bukan `drag` Motion,
     supaya `touch-action` dan seleksi teks di isi lembar tidak ikut berubah.
   - `prefers-reduced-motion`: lembar langsung di tempat, seperti aturan CSS lain. */
function SheetModal({ children, closing = false, label = 'Panel', onClose, wide = false, smooth = false, tetap = false, penuh = false }) {
  const box = useRef(null)
  const scrim = useRef(null)
  const anims = useRef([])
  const yRef = useRef(reduced() ? 0 : farY())
  const grab = useRef(null)
  const closingRef = useRef(closing)
  closingRef.current = closing
  const backTimer = useRef(0)

  useEscape(onClose, { active: !!onClose })
  useFocusTrap(box)
  useRevealFocus(box)
  useEdgeBounce(box)
  const pin = usePinnedInsets(box, tetap)

  /* Sebelum paint, bukan effect pasif: `lockScroll` memindahkan body ke
     `position: fixed` dan menghilangkan scrollbar, yang merelayout seluruh
     dokumen. Kalau itu jatuh setelah frame pertama, reflow-nya bertabrakan
     dengan frame-frame awal animasi naik dan terasa patah-patah. */
  useLayoutEffect(() => {
    lockScroll()
    return unlockScroll
  }, [])

  const cancelAnims = () => {
    for (const a of anims.current) { try { a.cancel() } catch { /* sudah selesai */ } }
    anims.current = []
  }
  /* Posisi visual sekarang, untuk melanjutkan animasi yang dibalik di tengah jalan. */
  const readY = () => {
    const el = box.current
    const t = el ? getComputedStyle(el).transform : ''
    if (t && t !== 'none') {
      try { return new DOMMatrixReadOnly(t).m42 || 0 } catch { /* peramban lama */ }
    }
    return yRef.current
  }
  const paint = (v, far) => {
    const el = box.current
    if (el) el.style.transform = sheetFrame(v, far).transform
    if (scrim.current) scrim.current.style.opacity = String(dimFor(v, far))
  }
  /* Satu animasi di compositor. `keep` menahan frame terakhir (tutup): tanpa itu lembar
     tersentak terlihat lagi selama sisa jeda tahan 320 ms. */
  const slide = (to, dur, easing, keep) => {
    const el = box.current
    if (!el) return
    const far = farY()
    const from = readY()
    cancelAnims()
    el.style.transform = ''
    if (scrim.current) scrim.current.style.opacity = ''
    yRef.current = to
    if (!(dur > 0)) return
    const fill = keep ? 'forwards' : 'backwards'
    anims.current = [el.animate([sheetFrame(from, far), sheetFrame(to, far)], { duration: dur, easing, fill })]
    if (scrim.current) {
      anims.current.push(scrim.current.animate(
        [{ opacity: dimFor(from, far) }, { opacity: dimFor(to, far) }],
        { duration: dur, easing: 'linear', fill },
      ))
    }
  }

  /* Buka saat mount, tutup saat `closing` jadi true (atau kembali buka bila dibuka lagi selama ditahan).
     Animasi sebelumnya dibatalkan di dalam `slide`; yang baru mulai dari posisi terakhir. */
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return undefined
    if (reduced()) {
      cancelAnims()
      yRef.current = 0
      el.style.transform = ''
      if (scrim.current) scrim.current.style.opacity = ''
      return undefined
    }
    if (closing) slide(farY(), gerakMs(TWEEN_CLOSE.duration * 1000), EASE_SHEET_CLOSE, true)
    else slide(0, DUR_SHEET_OPEN, EASE_SHEET_OPEN, false)
    return undefined
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing])

  useEffect(() => () => {
    clearTimeout(backTimer.current)
    for (const a of anims.current) { try { a.cancel() } catch { /* sudah selesai */ } }
  }, [])

  /* Penanda global selama animasi BUKA sheet. Navigasi di dalam lapisan
     (`navTransition`) melewati View Transition bila penanda ini masih ada:
     mengganti isi di tengah animasi buka menghasilkan snapshot setengah jadi.
     Animasi buka selesai terlihat ±300 ms; penanda dilepas 480 ms. (Panel penuh
     punya penanda sendiri di `FullModal`.) */
  useEffect(() => {
    const el = document.documentElement
    el.classList.add('panel-opening')
    const t = setTimeout(() => el.classList.remove('panel-opening'), gerakMs(480))
    return () => { clearTimeout(t); el.classList.remove('panel-opening') }
  }, [])

  /* Tarikan pegangan. `setPointerCapture` menjaga gestur tetap milik pegangan walau jari keluar darinya. */
  const onGrabDown = (e) => {
    if (!onClose || closingRef.current) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    clearTimeout(backTimer.current)
    const y0 = readY()
    cancelAnims()
    yRef.current = y0
    paint(y0, farY())
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* tak didukung: gestur tetap jalan */ }
    grab.current = { id: e.pointerId, y0: e.clientY, base: y0, samples: [{ y: e.clientY, t: e.timeStamp }] }
  }
  const onGrabMove = (e) => {
    const g = grab.current
    if (!g || g.id !== e.pointerId) return
    const v = pullY(g.base + (e.clientY - g.y0))
    yRef.current = v
    paint(v, farY())
    g.samples.push({ y: e.clientY, t: e.timeStamp })
    if (g.samples.length > 6) g.samples.shift()
  }
  const onGrabUp = (e) => {
    const g = grab.current
    if (!g || g.id !== e.pointerId) return
    grab.current = null
    if (e.type !== 'pointercancel' && onClose && shouldDismiss(yRef.current, velocityOf(g.samples))) {
      onClose()
      /* Bila pemanggil menolak menutup, `closing` tetap false: kembalikan lembar. */
      backTimer.current = setTimeout(() => {
        if (!closingRef.current) slide(0, DUR_SHEET_BACK, EASE_SHEET_BACK, false)
      }, 120)
    } else {
      slide(0, DUR_SHEET_BACK, EASE_SHEET_BACK, false)
    }
  }

  /* Tinggi dan posisi lembar mengikuti area yang terlihat di atas keyboard lewat
     --vv-top/--vv-bottom (lihat lib/viewport.js). Dulu: `height` dari
     visualViewport.height di `top: 0`, yang meleset begitu visual viewport
     tergeser — lembar turun ke bawah keyboard dan tombol Simpan terpotong.

     Latar gelap adalah anak tersendiri (bukan latar pembungkus) supaya opasitasnya bisa mengikuti
     posisi lembar tanpa ikut memudarkan lembar. Lembar diberi `relative`: tanpa transform (saat diam,
     animasi selesai) elemen tak berposisi tergambar DI BAWAH latar yang berposisi. */
  return (
    <div data-no-swipe="" className={'fixed inset-x-0 z-50 flex items-end justify-center overscroll-contain px-3 sm:items-center '
      + (closing ? 'pointer-events-none' : '')}
         style={{ ...(tetap ? { top: 0, height: 'var(--app-h, 100%)' } : { top: 'var(--vv-top, 0px)', bottom: 'var(--vv-bottom, 0px)' }), paddingTop: pin?.paddingTop ?? 'calc(max(var(--safe-area-inset-top, env(safe-area-inset-top, 0px)), 24px) + 8px)' }}>
      {/* APK: blur ada di lapisan sendiri yang diam (`.sheet-blur`), jadi langsung tampil tanpa dihitung ulang
          tiap frame; lapisan gelap di atasnya yang mengikuti gerak lembar. Di web lapisan ini tersembunyi. */}
      <div aria-hidden="true" data-out={closing ? '' : undefined} className="sheet-blur" />
      <div ref={scrim} aria-hidden="true" className="scrim-sheet scrim-split absolute inset-0"
           onClick={() => { if (onClose && !closingRef.current) onClose() }} />
      <div ref={box} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
             className={'surface hide-scroll relative w-full overflow-y-auto overscroll-contain mb-[max(0.75rem,env(safe-area-inset-bottom))] rounded-[32px] border border-line bg-white p-5 sm:mb-0 overlay-flat sm:max-w-md focus:outline-none' + (wide ? ' lg:max-w-2xl' : '') + (penuh ? ' max-sm:h-[92%]' : '')}
             data-susul-modal="" data-penuh={penuh ? '' : undefined} style={{ maxHeight: '92%', transformOrigin: '50% 100%', ...(pin && { marginBottom: pin.marginBottom }) }}>
        {/* Pegangan sheet (iOS/One UI); hanya HP, di desktop sheet jadi kartu tengah. Area sentuhnya
            selebar lembar dan ±38 px tinggi (jauh lebih besar dari batang 6 px); tata letak isi
            di bawahnya tetap sama seperti sebelumnya. `touch-none`: gestur tarik tidak diambil
            gulir browser. */}
        <div aria-hidden="true" onPointerDown={onGrabDown} onPointerMove={onGrabMove} onPointerUp={onGrabUp} onPointerCancel={onGrabUp}
             className={'-mx-5 -mt-5 mb-[-0.5rem] flex touch-none justify-center pb-5 pt-3 sm:hidden ' + (onClose ? 'cursor-grab' : '')}>
          <span className="h-1.5 w-12 rounded-full bg-muted/40" />
        </div>
        {smooth ? <AnimatedHeight>{children}</AnimatedHeight> : children}
        {/* Ruang gulir, bukan padding: padding ikut mendorong kaki lembar yang menempel ke atas keyboard. */}
        {penuh && <div aria-hidden="true" style={{ height: 'var(--kb-h, 0px)' }} />}
      </div>
    </div>
  )
}

/* ===== Panel layar penuh dengan animasi "jeli" dari lingkaran avatar ===== */

const DUR_CLIP = gerakMs(460) // buka: lingkaran menyebar ke seluruh layar
const DUR_OUT = gerakMs(440) // tutup: lingkaran menyusut kembali ke avatar
const DUR_FADE = gerakMs(340) // isi memudar — hanya saat MENUTUP, hampir selama lingkarannya
/* Landasan lambat, bukan teleport. Kurva lama `(.22,.61,.25,1)` punya kemiringan
   awal 2,77x kecepatan rata-rata: pada 54 ms radius sudah 280 px, jadi tombol
   asalnya hilang sebelum sempat terbaca dan animasinya terasa "pop". Kurva ini
   mulai pelan (kemiringan 0,34x) lalu mengejar, jadi asal tombol tetap terlihat
   di frame-frame pertama. */
const EASE_OPEN = 'cubic-bezier(.35,.12,.2,1)'
const EASE_CLOSE = 'cubic-bezier(.4,0,.2,1)' // melambat halus, tanpa overshoot

/* Di APK (WebView) `clip-path` seluas layar diraster ulang tiap frame dan terasa patah-patah.
   Gantinya cakram warna latar yang diperbesar dengan `transform` (dikerjakan GPU), isinya
   memudar masuk. Durasi dan kurvanya sama dengan animasi `clip-path` PWA supaya temponya sama. */

/* Panel penuh adalah persegi, jadi trik scale + border-radius foto (PhotoViewer)
   tidak bisa dipakai — hasilnya pil, bukan lingkaran. Yang benar: clip-path
   circle() yang membesar dari pusat avatar, sementara foto di dalam panel IKUT
   bergerak dari avatar yang diketuk ke tempatnya (shared element).
   Kenapa foto harus ikut: avatar header 44 px di (16,24) sedangkan foto panel
   56 px di (±33,86). Tanpa jangkar ini lingkarannya tumbuh di satu tempat dan
   fotonya sudah duduk di tempat lain, jadi keduanya terbaca "tidak nyambung".
   origin = { x, y, r } relatif terhadap sudut kiri-atas panel (0,0 = viewport).
   originEl = elemen DOM lingkaran avatar; diukur ULANG di dalam layout effect —
   lihat measureOrigin. */
function FullModal({ children, closing, origin, originEl, label = 'Panel', onClose }) {
  const panelRef = useRef(null)
  const innerRef = useRef(null)
  const animsRef = useRef([])

  /* Escape menutup panel teratas; fokus dikurung di dalam panel dan dikembalikan
     ke tombol asal saat panel dilepas. `innerRef` dipakai sebagai akar karena
     isi panel penuh yang bisa difokus ada di dalam scroller-nya. */
  useEscape(onClose, { active: !!onClose })
  useFocusTrap(innerRef)
  useRevealFocus(innerRef)

  /* Penanda animasi buka untuk panel penuh: lingkaran 460 ms (atau geser naik
     300 ms) → 520 ms. */
  useEffect(() => {
    const el = document.documentElement
    el.classList.add('panel-opening')
    const t = setTimeout(() => el.classList.remove('panel-opening'), gerakMs(520))
    return () => { clearTimeout(t); el.classList.remove('panel-opening') }
  }, [])
  // Mode animasi diputuskan sekali saat mount:
  // - 'circle' bila asal animasi terukur dan pengguna tidak minta gerak minim,
  // - 'swipe' (panel naik dari bawah layar) untuk sisanya — panel Catat dan
  //   panel ubah transaksi tidak punya elemen asal.
  const [mode] = useState(() => (origin && !reduced() ? 'circle' : 'swipe'))

  /* Mode `circle` mengunci scroll di layout effect (lebih awal, sebelum mengukur
     avatar). Mode `swipe` juga WAJIB mengunci di layout effect, bukan effect
     pasif: `lockScroll` mengubah body jadi `position: fixed` (relayout seluruh
     dokumen), dan kalau itu terjadi setelah frame pertama, reflow-nya menabrak
     frame-frame awal animasi naik sehingga panel Catat terasa patah-patah.
     Penghitungnya idempoten, jadi dua pasang kunci tetap aman. */
  useLayoutEffect(() => {
    if (mode === 'circle') return undefined
    lockScroll()
    return unlockScroll
  }, [mode])

  const oRef = useRef(origin)
  const elRef = useRef(originEl)
  const [willing, setWilling] = useState(false)
  /* APK memakai cakram + fade (lihat catatan EASE_CLOSE); PWA tetap `clip-path`. */
  const [lite] = useState(() => mode === 'circle' && document.documentElement.classList.contains('native'))
  const diskRef = useRef(null)
  /* Klon foto untuk animasi TUTUP (lihat makeGhost). */
  const [ghost, setGhost] = useState(null)
  const ghostRef = useRef(null)
  // Selalu ikuti elemen yang terbaru dari prop — efek ini jalan tiap render,
  // jadi saat menutup elRef menunjuk elemen yang masih hidup di dokumen.
  useEffect(() => { elRef.current = originEl })

  const cancelAnims = () => {
    for (const a of animsRef.current) { try { a.cancel() } catch { /* sudah selesai */ } }
    animsRef.current = []
  }

  useEffect(() => () => {
    cancelAnims()
  }, [])

  /* Ukur ULANG dari elemen hidup, di dalam layout effect: panel sudah ada di
     DOM dan `html { overflow: hidden }` sudah terpasang, jadi lebar viewport
     tidak berubah lagi setelah frame pertama. Pengukuran saat klik bisa
     meleset karena itu. r = min(w,h)/2 supaya elemen yang tidak persegi tidak
     menghasilkan radius kebesaran. */
  const measureOrigin = (panel) => {
    const el = elRef.current
    if (!el || !el.isConnected) return
    const b = el.getBoundingClientRect()
    if (!b.width || !b.height) return
    const pr = panel.getBoundingClientRect()
    oRef.current = {
      x: b.left + b.width / 2 - pr.left,
      y: b.top + b.height / 2 - pr.top,
      r: Math.min(b.width, b.height) / 2,
    }
  }

  /* Jarak ke sudut PANEL (fixed inset-0), bukan window.innerWidth/Height: di
     Chrome mobile keduanya bisa berbeda saat address bar tampil, dan sudut
     layar jadi bolong di akhir animasi. */
  const radiusFull = (panel) => {
    const o = oRef.current
    const r = panel.getBoundingClientRect()
    return Math.hypot(
      Math.max(o.x - r.left, r.right - o.x),
      Math.max(o.y - r.top, r.bottom - o.y),
    )
  }

  /* Foto di panel bergerak dari avatar yang diketuk ke tempat akhirnya.
     Skalanya disamakan supaya di frame pertama fotonya persis seukuran avatar
     header; transform-origin default (tengah) jadi pusatnya tidak bergeser.

     Foto WAJIB dinaikkan di atas kepala sticky (OneHeader: bilah `z-20`, baris
     panah/chevron `z-30`) selama animasi. Titik awal foto (avatar header) persis
     di tempat chevron, dan titik tujuannya ada di pita header (±62 px), jadi
     tanpa ini foto menyelinap DI BELAKANG tulisan "Profil" atau chevron tampak
     menimpa foto. Dinaikkan hanya selama animasi: kalau permanen, foto akan
     mengapung di atas header saat halaman digulir. */
  const raisePhoto = (photo) => {
    photo.style.position = 'relative'
    photo.style.zIndex = '40' // di atas baris panah OneHeader (z-30)
  }
  const lowerPhotoIn = (inner) => {
    const photo = inner?.querySelector('[data-profil-avatar]')
    if (!photo) return
    photo.style.position = ''
    photo.style.zIndex = ''
  }

  const photoAnim = (panel, inner, out, dur) => {
    const photo = inner.querySelector('[data-profil-avatar]')
    if (!photo) return null
    const f = photo.getBoundingClientRect()
    const pr = panel.getBoundingClientRect()
    if (!f.width || !f.height) return null
    const o = oRef.current
    const s = (o.r * 2) / f.width
    const dx = (o.x + pr.left) - (f.left + f.width / 2)
    const dy = (o.y + pr.top) - (f.top + f.height / 2)
    const travel = `translate(${dx}px, ${dy}px) scale(${s})`
    raisePhoto(photo)
    /* Saat MENUTUP foto TETAP di atas header sampai panel dilepas Dashboard;
       menurunkannya di sini akan membuatnya "nyelip" ke belakang tulisan di
       frame-frame terakhir. Yang menurunkan saat membuka adalah `startOpen`
       (menempel pada `clip.finished`) — bukan animasi foto itu sendiri, supaya
       hanya ada satu jalur dan pembatalan (dibuka lagi / StrictMode) tidak
       menurunkan apa pun. */
    return photo.animate(
      out ? [{ transform: 'none' }, { transform: travel }] : [{ transform: travel }, { transform: 'none' }],
      /* `backwards` (bukan `none`): kalau WAAPI baru menyelesaikan `startTime`
         setelah paint pertama, frame itu akan menampilkan foto di tempat
         AKHIRNYA. `backwards` mengunci frame awal ke posisi asal tanpa
         meninggalkan gaya apa pun setelah animasi selesai (itu sebabnya `both`
         dilarang — lihat AGENTS.md). */
      { duration: dur, easing: out ? EASE_CLOSE : EASE_OPEN, fill: out ? 'forwards' : 'backwards' },
    )
  }

  /* Klon foto untuk animasi MENUTUP.
     Kenapa perlu klon: `inner` (isi panel) memudar 340 ms dan panelnya memudar
     sampai 0 di ujung, jadi foto yang tinggal DI DALAM panel selalu hilang
     lebih dulu daripada cakramnya mendarat di avatar — keluhan "foto profil
     ketutup cakram". Klon ini lapisan `fixed` di ATAS panel (z-[51]), di luar
     `inner`, jadi ia tidak ikut memudar; foto aslinya disembunyikan supaya
     tidak ada dua foto. Tujuannya persis pusat/radius akhir `clip` supaya
     serah terimanya mulus. */
  const makeGhost = (panel, inner) => {
    const photo = inner.querySelector('[data-profil-avatar]')
    const img = photo?.querySelector('img')
    if (!photo || !img) return null
    const f = photo.getBoundingClientRect()
    if (!f.width || !f.height) return null
    /* Foto yang sedang tergulir keluar panel tidak dikloning: klon tidak ikut
       terpotong scroller, jadi hasilnya akan berbeda dari aslinya. */
    if (f.top < 0 || f.left < 0 || f.bottom > window.innerHeight || f.right > window.innerWidth) return null
    const o = oRef.current
    const pr = panel.getBoundingClientRect()
    const d = o.r * 2
    photo.style.visibility = 'hidden'
    /* Rumusnya sama dengan `photoAnim`: transform-origin default adalah TENGAH
       elemen, jadi `scale` tidak menggeser pojok kiri-atas — yang disasar
       adalah pusatnya. Dulu di sini dipakai `- d / 2 - f.left`, jadi klon
       mendarat meleset (f.width - d) / 2 = 6 px di 56 → 44 px. */
    return {
      src: img.currentSrc || img.src,
      left: f.left, top: f.top, size: f.width,
      dx: (o.x + pr.left) - (f.left + f.width / 2),
      dy: (o.y + pr.top) - (f.top + f.height / 2),
      scale: d / f.width,
    }
  }

  /* Animasi klon berjalan setelah node-nya benar-benar ada di DOM (state baru
     dipasang = render berikutnya). Efek ini hanya menyentuh klon, jadi tidak
     bergantung pada `closing` lagi. */
  useLayoutEffect(() => {
    const el = ghostRef.current
    if (!ghost || !el) return
    const frames = [{ transform: 'none' }, { transform: `translate(${ghost.dx}px, ${ghost.dy}px) scale(${ghost.scale})` }]
    if (ghost.open) frames.reverse()
    const a = el.animate(frames,
      { duration: ghost.dur ?? DUR_OUT, easing: ghost.easing ?? EASE_CLOSE, fill: ghost.open ? 'both' : 'forwards' })
    animsRef.current.push(a)
    return () => { try { a.cancel() } catch { /* sudah selesai */ } }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ghost])

  const unhidePhoto = (inner) => {
    const photo = inner?.querySelector('[data-profil-avatar]')
    if (photo) photo.style.visibility = ''
  }

  /* Buka: lingkaran menyebar dari avatar ke seluruh panel, sementara foto ikut
     bergerak dari avatar yang diketuk. */
  const startOpen = (panel, inner) => {
    const o = oRef.current
    /* Tameng `z-[49]` (dirender selama `willing`) menangkap ketukan di luar
       lingkaran: `clip-path` ikut memotong hit-test, jadi tanpa tameng ini klik
       susulan bisa jatuh ke Dashboard di bawah panel yang sedang membuka. */
    setWilling(true)
    const clip = panel.animate(
      [
        { clipPath: `circle(${o.r}px at ${o.x}px ${o.y}px)` },
        { clipPath: `circle(${radiusFull(panel)}px at ${o.x}px ${o.y}px)` },
      ],
      /* `backwards`: frame pertama WAJIB lingkaran sebesar tombol. Dengan `none`
         ada satu frame kesempatan panel tampil penuh sebelum `startTime` WAAPI
         selesai ditentukan — persis yang terbaca "asal animasinya bukan tombol". */
      { duration: DUR_CLIP, easing: EASE_OPEN, fill: 'backwards' },
    )
    /* Tidak ada fade isi saat membuka: lingkaran yang membesar sudah jadi
       penutupnya, dan foto harus utuh di frame pertama supaya menyambung
       dengan avatar yang diketuk. */
    const move = photoAnim(panel, inner, false, DUR_CLIP)
    animsRef.current = [clip, move].filter(Boolean)
    /* Foto diturunkan di sini, bukan dari `move.finished`: `clip` adalah
       animasi yang pasti selesai pada waktunya, dan setelah lingkaran penuh
       foto sudah duduk di tempatnya (tidak lagi menimpa header). */
    clip.finished
      .then(() => { setWilling(false); lowerPhotoIn(inner) })
      .catch(() => { /* dibatalkan (dibuka lagi) — biarkan tetap naik */ })
  }

  /* Menutup: lingkarannya menyusut ke posisi TERBARU avatar (elemen diukur ulang
     bila masih di dokumen), foto kembali ke sana, dan panel ikut memudar — tanpa
     ini, frame-frame terakhir menampilkan cakram padat berisi konten Profil yang
     menutupi foto, lalu "patah" saat unmount. */
  const closeAnim = (panel, inner) => {
    const o = oRef.current
    setWilling(true)
    /* fill: 'forwards' menahan kondisi terakhir sampai panel benar-benar
       dilepas Dashboard — tidak ada satu pun frame penuh sebelum menghilang. */
    const clip = panel.animate(
      [
        { clipPath: `circle(${radiusFull(panel)}px at ${o.x}px ${o.y}px)` },
        { clipPath: `circle(${o.r}px at ${o.x}px ${o.y}px)` },
      ],
      { duration: DUR_OUT, easing: EASE_CLOSE, fill: 'forwards' },
    )
    /* Panel ikut memudar, tapi baru di ujung: cakram harus terlihat utuh
       menyusut sampai seukuran tombol, baru larut. Dulu memudar mulai 55%,
       saat radius masih ~173 px — hasilnya panel seolah hilang di tengah layar,
       bukan kembali ke asalnya. Isi (`fade`) hampir selama lingkaran supaya
       tidak ada cakram polos yang melayang di sisa animasi. */
    const dim = panel.animate(
      [
        { opacity: 1, offset: 0 },
        { opacity: 1, offset: 0.8 },
        { opacity: 0, offset: 1 },
      ],
      { duration: DUR_OUT, easing: 'ease-in', fill: 'forwards' },
    )
    const fade = inner.animate([{ opacity: 1 }, { opacity: 0 }],
      { duration: DUR_FADE, easing: 'linear', fill: 'forwards' })
    /* Foto: kalau bisa dikloning, foto asli disembunyikan dan klon yang
       bergerak; kalau tidak (foto tergulir / tidak ada foto), jalur lama
       tetap dipakai supaya tidak ada regresi. */
    const g = makeGhost(panel, inner)
    if (g) setGhost(g)
    const move = g ? null : photoAnim(panel, inner, true, DUR_OUT)
    animsRef.current = [clip, dim, fade, move].filter(Boolean)
    clip.finished
      .then(() => { setWilling(false); setGhost(null) })
      .catch(() => { /* dibatalkan */ })
  }

  /* Versi APK dari `startOpen`/`closeAnim`: hanya `transform` dan `opacity`, tanpa `clip-path`.
     Tempo sama dengan PWA (DUR_CLIP/DUR_OUT); isi memudar masuk supaya tidak muncul mendadak. */
  const liteAnim = (panel, inner, out) => {
    const disk = diskRef.current
    if (!disk) return
    const o = oRef.current
    const r = radiusFull(panel)
    const dur = out ? DUR_OUT : DUR_CLIP
    const easing = out ? EASE_CLOSE : EASE_OPEN
    Object.assign(disk.style, {
      display: 'block', left: `${o.x - r}px`, top: `${o.y - r}px`, width: `${r * 2}px`, height: `${r * 2}px`,
    })
    panel.style.backgroundColor = 'transparent'
    setWilling(true)
    const small = `scale(${o.r / r})`
    const grow = disk.animate(
      out ? [{ transform: 'none' }, { transform: small }] : [{ transform: small }, { transform: 'none' }],
      { duration: dur, easing, fill: out ? 'forwards' : 'backwards' },
    )
    const fade = inner.animate(
      out
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.15 }, { opacity: 1, offset: 0.6 }, { opacity: 1, offset: 1 }],
      { duration: out ? DUR_FADE : dur, easing: 'linear', fill: out ? 'forwards' : 'backwards' },
    )
    const dim = out
      ? panel.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.8 }, { opacity: 0, offset: 1 }],
        { duration: dur, easing: 'ease-in', fill: 'forwards' })
      : null
    /* Pita pudar di atas bilah navigasi Android (`::after` panel Kelola/Pengaturan, lihat navigasi.css)
       ikut jam isi. Pseudo-elemen tak ada di panel tanpa `[data-flat]` dan WebView lama bisa menolak. */
    let band = null
    try {
      band = panel.animate(
        out
          ? [{ opacity: 1 }, { opacity: 0 }]
          : [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.15 }, { opacity: 1, offset: 0.6 }, { opacity: 1, offset: 1 }],
        { duration: dur, easing: out ? 'ease-in-out' : 'linear', fill: out ? 'forwards' : 'backwards', pseudoElement: '::after' },
      )
    } catch { /* tanpa dukungan pseudoElement */ }
    const g = makeGhost(panel, inner)
    if (g) setGhost({ ...g, open: !out, dur, easing })
    animsRef.current = [grow, fade, dim, band].filter(Boolean)
    grow.finished
      .then(() => {
        setWilling(false)
        setGhost(null)
        if (out) return
        disk.style.display = 'none'
        panel.style.backgroundColor = ''
        unhidePhoto(inner)
      })
      .catch(() => { /* dibatalkan */ })
  }

  /* Buka saat mount, tutup saat `closing` jadi true. Mount ganda di dev
     (StrictMode) aman: cleanup membatalkan animasi, run berikutnya
     menjalankan ulang dari awal sebelum ada frame tergambar. */
  useLayoutEffect(() => {
    if (mode !== 'circle') return
    const panel = panelRef.current
    const inner = innerRef.current
    if (!panel || !inner) return
    cancelAnims()
    /* Kunci scroll SEBELUM mengukur: menghilangkan scrollbar bisa menggeser
       seluruh halaman (dan panel) beberapa piksel. Efek pasif di `Modal` baru
       berjalan setelah layout effect ini, jadi tanpa baris ini yang diukur
       adalah layout lama. */
    lockScroll()
    measureOrigin(panel)
    if (lite) liteAnim(panel, inner, closing)
    else if (closing) closeAnim(panel, inner)
    else startOpen(panel, inner)
    return () => { cancelAnims(); setGhost(null); unhidePhoto(inner); unlockScroll() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing])

  if (mode === 'circle') {
    return (
      <>
        {/* Tameng selama animasi lingkaran. `clip-path` ikut memotong hit-test,
            jadi area di luar lingkaran TIDAK menangkap ketukan dan dobel-tap
            avatar bisa menekan tombol Dashboard di belakangnya. Tameng
            transparan setingkat di bawah panel menutup Dashboard, sementara
            panelnya sendiri (z-50) tetap bisa dipakai — isi Profil tidak ikut
            "dingin" selama 540 ms pembukaan. Saat MENUTUP tampilan sudah
            dikunci `lockInput()` dari Dashboard (selector `#root`), tameng ini
            cuma jaring kedua kalau timer kunci telat. */}
        {willing && <div aria-hidden="true" className="fixed inset-0 z-[49]" />}
        {/* Klon foto saat menutup — di atas panel (z-50) dan di bawah toast
            (z-[60]); tidak menangkap ketukan dan tidak dibacakan pembaca layar. */}
        {ghost && (
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[51]">
            <img ref={ghostRef} src={ghost.src} alt="" referrerPolicy="no-referrer" draggable={false} data-profil-ghost=""
                 className="absolute rounded-full object-cover"
                 style={{ left: ghost.left, top: ghost.top, width: ghost.size, height: ghost.size }} />
          </div>
        )}
        {/* `will-change: clip-path` DIPASANG TETAP selama panel ada, bukan
            dinyalakan/dimatikan. Dulu ia hidup hanya selama animasi
            (`willing`), jadi ada dua peristiwa layer: dipromosikan saat
            animate() dimulai dan dilepas di `clip.finished` (±460 ms). Tepat
            saat dilepas itu panel seluas layar diraster ulang di luar layer,
            dan beberapa tombol berlatar aksen (`--chip`, `color-mix`
            transparan) sempat tergambar PUTIH satu frame — keluhan pemilik.
            Karena animasi buka dan tutup sama-sama memakai `clip-path`, tidak
            ada alasan melepasnya selama panel terbuka; promosi terjadi sekali
            di paint pertama (sebelum ada frame tergambar) dan tidak ada
            demosi sampai panel dilepas. {@link willing} sekarang hanya
            mengurus tameng ketukan.
            Hanya `clip-path` — BUKAN `opacity` (hanya dianimasikan saat
            menutup), dan BUKAN `transform` (itu akan menjadikan panel
            containing block dan merusak `position: fixed` di dalamnya). */}
        <div ref={panelRef} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
             data-panel-full="" data-no-swipe="" className={'fixed inset-x-0 z-50 bg-[var(--base)] outline-none' + (lite ? ' overflow-hidden' : '')}
             style={{ willChange: lite ? undefined : 'clip-path', top: 'var(--vv-top, 0px)', bottom: 'var(--vv-bottom, 0px)' }}>
          {lite && <div ref={diskRef} aria-hidden="true" className="pointer-events-none absolute hidden rounded-full bg-[var(--base)] will-change-transform" />}
          <div ref={innerRef} className="hide-scroll relative h-full overflow-y-auto overscroll-contain">
            {children}
          </div>
        </div>
      </>
    )
  }

  /* Panel penuh tanpa elemen asal (Catat, ubah transaksi): naik dari bawah lalu
     turun lagi saat ditutup, lewat animasi CSS `.anim-swipe` / `.anim-swipe-out`
     (index.css), BUKAN Motion. Animasi transform CSS jalan di compositor dan
     otomatis dipromosikan jadi layer, sedangkan Motion menulis `transform` dari
     JS tiap frame tanpa `will-change`: panel setinggi layar (form Catat penuh
     ikon) diraster ulang tiap frame dan terasa patah-patah di HP kelas menengah.
     `will-change: transform` sengaja tidak dipakai — ia membuat containing block
     permanen dan merusak `position: fixed` lembar di dalam panel. Keyframe CSS
     berakhir di `transform: none`, jadi tidak ada transform identitas tersisa.
     Jangan dikembalikan ke `clip-path` (pita raster) maupun ke Motion. */
  return (
    <div ref={panelRef} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
         data-panel-full="" data-no-swipe=""
         className={'fixed inset-x-0 z-50 bg-[var(--base)] outline-none '
           + (closing ? 'anim-swipe-out' : 'anim-swipe')}
         style={{ top: 'var(--vv-top, 0px)', bottom: 'var(--vv-bottom, 0px)' }}>
      <div ref={innerRef} className="hide-scroll h-full overflow-y-auto overscroll-contain">{children}</div>
    </div>
  )
}