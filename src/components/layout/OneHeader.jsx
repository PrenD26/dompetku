import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from '../ui/Icon'
import { SCROLL_UNLOCKED, isScrollLocked } from '../../lib/view/scrolllock'
import { reduced } from '../../lib/view/smooth'
import { EXPAND_AT, IKUT_GULIR, EXPAND_MS, SETTLE_MS, SNAP_EASE, SNAP_EASE_OUT, SNAP_MS, bezier, collapsedHeight, fadeLevels, fadeRange, keptScroll, nextCollapsed, planMode, spacerFor } from '../../lib/view/headerSnap'

/* Kepala halaman gaya One UI untuk SEMUA panel layar penuh (Kelola dan
   sub-halamannya, Profil, Pencarian, Arus kas, Tambah investasi, dst.).

   Susunannya (dari atas ke bawah, semuanya ikut tergulir kecuali bilah):
   1. Bilah atas: `sticky`, tapi tingginya 0 di alur, jadi TIDAK memakan ruang.
      Isinya hanya judul kecil (dan latar) yang menumpuk di atas area judul.
   2. Area judul: judul besar 36 px (+ `subtitle` kecil bila ada). Judulnya
      selalu berpusat di setengah tinggi area PENUH (`--hf`: 196 px, atau 120 px
      di layar pendek), apa pun tinggi area saat ini dan ada/tidaknya `subtitle`
      (subtitle menggantung di bawah judul, tidak ikut menggeser). Jadi posisi
      judul sama di semua menu; yang memendek hanya ruang di bawahnya.
   3. Baris aksi: SATU baris `sticky` di alur, tepat di batas viewing area dan
      interaction area. Kiri: panah kembali (`onBack`) atau node `left`; kanan:
      node `right`. Baris ini ikut tergulir naik lalu menempel di atas, jadi
      panah dan tombol kanan selalu sebaris dan tidak ada yang dobel.

   Dua keadaan, bukan gulir bebas (seperti One UI): header hanya punya posisi BESAR dan
   KECIL, tidak ada posisi di antaranya, jadi judul besar dan kecil tidak pernah tampil
   bersamaan. Aturannya ada di lib/view/headerSnap.js (dites di tests/test-header.mjs):
   - Satu aturan di SEMUA layar: header BESAR di gulir 0 (pemasangan pertama, pindah menu, panel
     baru) dan KECIL begitu isi digulir. Keadaannya turunan dari posisi gulir, bukan kebiasaan tiap
     halaman, jadi halaman pendek/panjang, tab utama dan panel berperilaku sama, dan memulihkan
     posisi gulir otomatis memulihkan header. Judul besar di paling atas juga mendekatkan menu
     di atas ke jangkauan jempol.
   - BESAR → KECIL: bila isi sudah digulir turun sedikit saja (> 8 px), area judul menutup
     sendiri (tinggi dianimasikan 450 ms, kurva `SNAP_EASE`) tanpa perlu digulir sampai habis. Judul
     besar memudar dulu, lalu judul kecil memudar masuk di samping tombol kembali/avatar.
   - KECIL → BESAR: hanya setelah isi sampai paling atas lagi (gulir <= 1 px); tarik ke
     bawah di paling atas juga membesarkannya, asal halaman memang bisa digulir. Gulir naik
     di tengah halaman tidak membesarkan header. Ini terjadi SEKETIKA begitu mencapai paling
     atas, tidak menunggu jari dilepas (jari masih menempel pun header langsung membuka).
   Menutup (BESAR → KECIL) hanya terjadi SETELAH JARI DILEPAS dan gulir berhenti (`SETTLE_MS`, menunggu
   luncuran/momentum). Selama jari menempel, judul dan isi digulir biasa mengikuti jari (tinggi
   area judul tidak berubah, jadi tidak ada lompatan), dan pudarnya ikut gulir: judul besar memudar
   habis dulu, baru judul kecil + latar bilah masuk, lalu berbalik bila digulir naik lagi
   (`fadeLevels`, sejauh `fadeRange` px). Saat snap, pudar yang tersisa dilanjutkan oleh transisi opacity
   dari nilai terakhirnya. Tinggi area judul digerakkan JS (rAF) bersama posisi gulir pada frame yang
   sama, bukan transisi CSS (`SNAP_EASE`): tinggi dan isi selalu sinkron (`keptScroll` menjaga isi tetap
   diam di layar), dan animasi bisa dihentikan bila jari menyentuh lagi di tengah gerak, lalu dilanjutkan
   begitu jari lepas.

   `miniSub`: baris kecil di bawah judul kecil (mis. total transaksi terpilih); judul besar memakai
   `subtitle` untuk hal yang sama.

   `backIcon`: ikon tombol `onBack`. Bawaannya panah kembali; panel tingkat teratas yang ditutup
   (Pengaturan) memakai 'x'. Tanpa `left` maupun `onBack` (tab utama), judul kecil dirapatkan ke
   tepi kiri isi halaman.

   Pindah menu/lapisan (Dashboard, `viewKey`): layar tujuan mendarat di posisi gulir yang terakhir
   diingat untuk layar itu (`winPos`, dicatat tiap kejadian gulir; belum pernah dibuka = 0), dengan header
   menurut posisi itu (besar di 0, kecil selain itu), jadi kembali dari submenu atau pindah menu
   bolak-balik tidak membuang posisi. `arrive()` memasang tinggi dan judul SEKETIKA, tanpa animasi:
   perpindahan sudah tertutup geser halaman, dan menganimasikan tinggi header juga membuat isi menu baru
   ikut naik-turun.
   Area judul kecil setinggi jarak tempel baris aksi (`collapsedHeight`), jadi baris aksi
   sudah tepat menempel di atas pada gulir 0 dan judul kecil sejajar dengannya.
   Selama animasi, gulir susulan diabaikan sebentar (`SNAP_LOCK_MS`) agar tidak bolak-balik,
   lalu posisi diperiksa ulang. `overflow-anchor` dimatikan di scroller supaya browser tidak
   menahan isi saat tinggi area judul berubah. `prefers-reduced-motion`: pindah tanpa animasi.
   Latar bilah ikut muncul saat kecil. TIDAK ada garis pemisah (One UI asli tidak punya).

   Latar bilah bukan kotak dengan tepi tegas, melainkan gradasi `--base`: opak di
   bagian yang dilewati judul kecil dan tombol, lalu memudar ke transparan sekitar
   32 px di bawahnya. Isi yang tergulir naik jadi larut perlahan, tidak terpotong
   lurus. Tanpa blur: `backdrop-filter` pada kotak bertepi tegas menggambar garis
   potong yang justru mau dihindari.

   Tiga mode menurut kelebihan tinggi isi (`natural`), dihitung ulang saat
   tinggi halaman berubah (`planMode`):
   - 'flat': tak ada kelebihan, judul penuh, tak ada gulir.
   - 'short': kelebihan kecil (muat bila area judul dipendekkan): area judul dipendekkan
     secukupnya sampai tak ada gulir sama sekali, judul tetap utuh dan tetap di
     tempatnya. Batas pendeknya = judul + sedikit napas di bawahnya.
   - 'snap': kelebihan lebih besar, header dua keadaan. Bila sisa jarak gulir saat header
     kecil kurang dari `MIN_ROOM`, ujung bawah halaman diberi ruang kosong sebesar
     kekurangannya, supaya posisi isi tidak terjepit di 0 dan header bisa dibesarkan lagi.

   Di mode jendela (Dashboard) header juga tetap BESAR dan tidak menutup bila halaman tidak
   benar-benar bisa digulir saat mini (`miniOverflow` < `MIN_ROOM`); ruang tambahan buatan saja tidak
   cukup, supaya menutup-membuka header tidak berulang di halaman pendek.

   Gerak judul ikut gulir: selain memudar, judul besar naik 10 px dan mengecil sampai 94% saat memudar,
   dan judul kecil naik dari 8 px di bawah tempatnya. Semuanya diturunkan dari `--bt`/`--tp` lewat CSS (tanpa
   JS tambahan di jalur gulir), jadi ikut jari saat menggulir dan ikut transisi saat snap (`both`).

   Variabel CSS (`--hh` tinggi area judul, `--bt` opasitas judul besar, `--tp` opasitas judul
   kecil, `--bb` latar bilah, serta `--bt-t`/`--tp-t`/`--bb-t` untuk transisinya) ditulis langsung ke DOM, tanpa state.
   Pembungkusnya `display: contents` agar `sticky` menempel terhadap seluruh
   halaman, bukan hanya pembungkus ini.

   `fold`: bagian halaman tepat di bawah baris aksi yang ikut LIPAT saat header kecil (kolom Cari di
   Ringkasan). Tingginya (`--ph`) dianimasikan bersama tinggi area judul pada rAF yang sama, jadi saat
   header menutup kolomnya MELUNCUR naik ke balik baris aksi sambil mengecil dan memudar (geser =
   selisih `--ph` dan `--pf`, skala/opasitas dari rasio `--pr`), dan isi di bawahnya naik menutup ruangnya;
   saat membesar ia meluncur turun keluar dari balik baris. Selama jari menempel kolom TIDAK dipudarkan
   (dulu mengikuti `--bt`, jadi lenyap di tempat padahal masih di layar): ia bergulir biasa bersama isi,
   dan baru melipat setelah jari dilepas bersama snap header. Tingginya ikut dihitung di `natural` dan `spacerFor` (diukur seolah masih
   penuh), jadi melipat tidak mengubah mode (flat/short/snap). Selama kecil ia `inert`. Akar diberi
   `data-mini="true|false"` supaya CSS (mis. ikon cari `.hdr-pop` di slot `right`) bisa muncul tepat saat
   header kecil, tanpa state React.

   `bleed`: bilah menembus margin samping 12 px milik bingkai (KelolaFrame,
   Profil). Matikan bila induknya tidak punya margin itu (Tambah investasi).

   Selama kunci gulir aktif (panel/sheet terbuka, lihat lib/view/scrolllock.js)
   mode jendela TIDAK menghitung ulang apa pun: `scrollY` palsu (0) dan dokumen
   menyusut, sehingga ruang kosong di ujung bawah ikut terhapus dan posisi gulir
   yang dipulihkan saat panel ditutup terpotong. Hitungan dilanjutkan begitu
   kunci dilepas (`SCROLL_UNLOCKED`).

   `windowScroll`: halaman digulir oleh jendela (tab utama di Dashboard), bukan
   oleh panel yang punya scroller sendiri. Tanpa ini efek dimatikan bila tak
   ada scroller (perilaku lama untuk panel). Pasang hanya SATU OneHeader mode
   ini dalam satu waktu: ruang kosong tambahan dipasang di `<body>`.

   `ready`: data pertama sudah siap. Selama masih false, mode jendela menahan
   header dalam keadaan besar penuh (isi masih kosong, jadi tinggi tidak boleh ikut berubah-ubah
   saat data masuk); setelah true (atau kunci gulir dilepas) ukuran sebenarnya
   dihitung ulang. Header jendela juga langsung digambar besar selama kunci gulir
   layar pembuka masih aktif — termasuk bila header baru ter-mount setelah sesi
   terbaca — karena pengukuran saat itu tidak bisa dipercaya. */
/* `lg` Tailwind v4 = 64rem. Dipakai untuk memilih kepala HP (OneHeader) atau kepala
   laptop; bila keduanya dipasang, hitungan gulirnya saling mengganggu. */
const LG = '(min-width: 64rem)'
export function useIsDesktop() {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(LG).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(LG)
    if (!mq) return undefined
    const sync = () => setOn(mq.matches)
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])
  return on
}

const scrollParentOf = (el) => {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY
    if (o === 'auto' || o === 'scroll') return p
  }
  return null
}
/* Posisi gulir terakhir tiap layar mode jendela (kunci = `viewKey`: menu, atau menu + lapisan Rencana).
   Tingkat modul supaya selamat dari pemasangan ulang efek. Layar yang belum pernah dibuka = 0. */
const winPos = {}

export default function OneHeader({ viewKey = null, title, subtitle = null, onBack, backLabel = 'Kembali', backIcon = 'chevron-left', left = null, right = null, fold = null, miniSub = null, bleed = true, windowScroll = false, ready = true, enter = false }) {
  const rootRef = useRef(null)
  const barRef = useRef(null)
  const regionRef = useRef(null)
  const h1Ref = useRef(null)
  const arrowRef = useRef(null)
  const rightRef = useRef(null)
  const foldRef = useRef(null)
  const foldInnerRef = useRef(null)
  const arriveRef = useRef(null)
  const keyRef = useRef(viewKey)
  /* Data pertama sudah siap? Selama belum, mode jendela menahan header dalam
     keadaan kecil (lihat `run`) supaya judul besar tidak sempat tergambar di
     atas layar pembuka. Disimpan di ref agar perubahan prop ini tidak memasang
     ulang seluruh efek. */
  const readyRef = useRef(ready)
  useLayoutEffect(() => { readyRef.current = ready }, [ready])
  const runRef = useRef(null)

  useLayoutEffect(() => {
    const root = rootRef.current
    const win = windowScroll
    const sc = win ? (document.scrollingElement || document.documentElement) : scrollParentOf(root)
    const region = regionRef.current
    if (!root || !sc || !region) return undefined
    /* Mode jendela: gulir didengar di `window`, dan tepi atas scroller selalu 0
       (rect <html> ikut bergeser saat digulir, jadi tidak boleh dipakai). */
    const evTarget = win ? window : sc
    const scTop = () => (win ? 0 : sc.getBoundingClientRect().top)
    const padTop = () => parseFloat(getComputedStyle(region).paddingTop) || 0
    const reduce = reduced()
    /* `--hm` = pengali gerak geser/skala judul (lihat `render`): 0 bila pengguna meminta gerak minim, jadi
       yang tersisa hanya pudar opasitas seperti sebelumnya. */
    root.style.setProperty('--hm', reduce ? '0' : '1')
    /* Transisi opasitas DAN transform dengan waktu yang sama: transform judul diturunkan dari `--bt`/`--tp`
       (yang berganti seketika saat snap), jadi tanpa ikut bertransisi ia akan melompat sementara
       opasitasnya masih memudar. */
    const both = (t) => (t === 'none' ? t : `${t}, ${t.replace('opacity', 'transform')}`)

    /* Tinggi area judul berubah di atas isi: tanpa ini browser menggeser posisi gulir
       supaya isi "diam", dan header tidak terlihat menutup. */
    const anchored = win ? [document.documentElement, document.body] : [sc]
    const prevAnchor = anchored.map((el) => el.style.overflowAnchor)
    anchored.forEach((el) => { el.style.overflowAnchor = 'none' })

    /* `host` = anak langsung scroller yang membungkus halaman. Ruang kosong
       tambahan di ujung bawah halaman dipasang sebagai padding-bawahnya. */
    let host = root.parentElement
    while (host && host.parentElement !== sc) host = host.parentElement
    if (!host) host = sc
    const basePad = parseFloat(getComputedStyle(host).paddingBottom) || 0
    let spacer = 0
    const setSpacer = (px) => {
      if (Math.abs(px - spacer) < 0.5) return
      spacer = px
      host.style.paddingBottom = (basePad + px) + 'px'
    }

    let mode = 'flat'
    let collapsed = false
    let bigOk = false /* halaman bisa digulir saat mini: judul besar boleh dibuka */
    /* Halaman pendek di mode jendela (`noRoom`): tinggi area judul tidak berubah, tapi halaman tetap bisa digulir
       sedikit. Judul besar tetap harus memudar dan judul kecil masuk mengikuti gulir (`follow`), kalau tidak judul
       besar terguling keluar layar dan halaman kehilangan judulnya. `scrollMax` = jarak gulir terjauh. */
    let fadeOnly = false
    /* Gulir (px) mulai kolom `fold` (kolom Cari) habis tertutup bilah atas. Di mode ikut gulir kolom itu tidak
       melipat, jadi ikon cari kecil (`.hdr-pop` lewat `data-mini`) baru boleh muncul setelah kolom besarnya hilang;
       kalau tidak, di halaman pendek keduanya tampil bersamaan. 0 = tanpa `fold`. */
    let foldGoneY = 0
    let scrollMax = 0
    /* Layar pembuka mengunci gulir sejak mount. Selama itu ukuran halaman palsu,
       jadi jangan diukur; tapi header jendela tetap harus digambar mini sejak
       frame pertama supaya tidak sempat terlihat besar saat overlay memudar. */
    let bootHold = win
    let touching = false
    let pinned = false /* header kecil sengaja di paling atas: jangan membesar sendiri */
    let pulled = false /* pengguna menarik ke bawah di paling atas selama sentuhan ini */
    let arriving = false /* `fit` dipanggil dari `arrive`: pudar judul diatur `arrive`, bukan `fit` */
    let touchY = null
    let settleTimer = 0
    let anim = 0
    let full = 196
    let collH = 0
    let curH = 196 /* tinggi area judul saat ini (digerakkan JS) */
    let foldFull = 0 /* tinggi penuh `fold` (diukur ulang tiap `fit`) */
    let curP = foldRef.current ? foldRef.current.offsetHeight : 0 /* tinggi `fold` saat ini (digerakkan JS) */
    let fadeR = 83 /* jarak gulir (px) tempat judul besar memudar dan judul kecil masuk */
    let lockUntil = 0
    const ease = bezier(...SNAP_EASE)
    const easeOut = bezier(...SNAP_EASE_OUT)
    const setVar = (k, v) => { if (root.style.getPropertyValue(k) !== v) root.style.setProperty(k, v) }
    const setH = (h) => { curH = h; setVar('--hh', h + 'px') }
    const setP = (p) => {
      curP = p
      if (!foldRef.current) return
      setVar('--ph', p + 'px')
      setVar('--pr', (foldFull > 0 ? Math.min(1, Math.max(0, p / foldFull)) : 1).toFixed(3))
    }
    /* Tinggi tujuan `fold`: terlipat hanya saat header kecil. */
    const foldOf = () => (collapsed ? 0 : foldFull)
    const stopAnim = () => { cancelAnimationFrame(anim); anim = 0 }

    const dockOf = () => {
      const arrow = arrowRef.current
      const px = arrow ? parseFloat(getComputedStyle(arrow).top) : NaN
      return Number.isFinite(px) ? px : padTop() + 6
    }
    const regionTopOf = () => region.getBoundingClientRect().top - scTop() + sc.scrollTop
    /* Tinggi area judul saat kecil: baris aksi tepat menempel pada gulir 0. */
    const measureCollH = () => collapsedHeight({ hasRow: !!arrowRef.current, dock: dockOf(), safeTop: padTop(), regionTop: regionTopOf() })

    /* Pudar ke keadaan akhir lewat transisi opacity (dari nilai terakhir, jadi menyambung dengan
       pudar yang mengikuti gulir). Judul besar memudar dulu, baru judul kecil masuk (dan sebaliknya): tak pernah menumpuk. */
    const paint = (c, animate) => {
      const a = animate && !reduce
      setVar('--bt', c ? '0' : '1')
      setVar('--tp', c ? '1' : '0')
      setVar('--bb', c ? '1' : '0')
      root.dataset.mini = c ? 'true' : 'false'
      if (foldRef.current) foldRef.current.inert = c
      /* Fade-through Material 3 di KEDUA arah: yang keluar cepat (accelerate), yang masuk baru mulai
         setelah yang keluar habis (decelerate), jadi judul besar dan kecil tak pernah tampil bersamaan.
         Membesar (c = false): kecil keluar 90 ms, besar masuk 210 ms setelah jeda 90 ms. Dulu besar masuk
         tanpa jeda sementara kecil masih pudar, sehingga terlihat seperti satu judul yang pindah dari
         kiri atas ke tengah. Kolom `fold` tidak memakai pudar ini: ia bergerak lewat tinggi (`--ph`). */
      setVar('--bt-t', both(a ? (c ? 'opacity 140ms cubic-bezier(.3,0,.8,.15)' : 'opacity 210ms cubic-bezier(.05,.7,.1,1) 90ms') : 'none'))
      setVar('--tp-t', both(a ? (c ? 'opacity 260ms cubic-bezier(.05,.7,.1,1) 170ms' : 'opacity 90ms cubic-bezier(.3,0,1,1)') : 'none'))
      setVar('--bb-t', a ? (c ? 'opacity 280ms cubic-bezier(.2,0,0,1) 40ms' : 'opacity 200ms cubic-bezier(.2,0,0,1)') : 'none')
      if (barRef.current) barRef.current.style.pointerEvents = c ? 'auto' : 'none'
    }

    /* Selama jari menempel / luncuran: pudar mengikuti gulir, tanpa transisi (langsung mengikuti jari). */
    const follow = () => {
      /* Halaman pendek: jarak pudar dipendekkan sebatas jarak gulir yang ada, supaya judul kecil sempat masuk penuh. */
      const f = fadeLevels(sc.scrollTop, fadeOnly ? Math.max(24, Math.min(fadeR, scrollMax)) : fadeR)
      setVar('--bt', f.big.toFixed(3))
      setVar('--tp', f.small.toFixed(3))
      setVar('--bb', f.bar.toFixed(3))
      setVar('--bt-t', 'none')
      setVar('--tp-t', 'none')
      setVar('--bb-t', 'none')
      if (barRef.current) barRef.current.style.pointerEvents = f.small > 0 ? 'auto' : 'none'
      /* Tanpa penutupan tinggi, penanda mini diturunkan dari pudar (ikon cari di baris aksi muncul bersama judul kecil). */
      if (fadeOnly) {
        const mini = f.small >= 0.5 && sc.scrollTop >= foldGoneY ? 'true' : 'false'
        if (root.dataset.mini !== mini) root.dataset.mini = mini
      }
    }

    /* Gerakkan tinggi area judul ke `hTo` dengan JS: tinggi dan posisi gulir ditulis pada frame yang sama.
       `keep` (menutup): gulir ikut berkurang sebesar penyusutan supaya isi tetap diam di layar. */
    const runAnim = (hTo, keep, fn = ease) => {
      stopAnim()
      const dur = hTo > curH ? EXPAND_MS : SNAP_MS /* membesar lebih singkat: lebih sedikit frame layout */
      const hFrom = curH
      const pFrom = curP
      const pTo = foldOf()
      const y0 = sc.scrollTop
      /* Posisi gulir akhir (menjaga isi tetap diam sejauh mungkin, tidak kurang dari 2 px). Gulir bergerak dari
         `y0` ke sini dengan kurva yang SAMA dengan tinggi header, jadi gerak isi di layar (tinggi - gulir) hanya
         satu kurva mulus. Dulu gulir dikurangi sebesar penyusutan lalu terhenti di batas bawah: isi diam dulu,
         lalu tiba-tiba ikut naik dengan kecepatan yang sudah tinggi (patahan). */
      const yEnd = keep ? keptScroll(y0, (hFrom - hTo) + (pFrom - pTo)) : y0
      const t0 = performance.now()
      const finish = () => {
        anim = 0
        setH(hTo)
        setP(pTo)
        if (keep) sc.scrollTop = yEnd
        schedule(Math.max(0, lockUntil - performance.now()) + 20)
        run()
      }
      if (reduce || (Math.abs(hTo - hFrom) < 0.5 && Math.abs(pTo - pFrom) < 0.5)) { finish(); return }
      lockUntil = t0 + dur + 40
      const step = (now) => {
        const u = Math.min(1, Math.max(0, (now - t0) / dur))
        if (u >= 1) { finish(); return }
        const k = fn(u)
        const h = hFrom + (hTo - hFrom) * k
        const p = pFrom + (pTo - pFrom) * k
        setH(h)
        setP(p)
        if (keep) sc.scrollTop = y0 + (yEnd - y0) * k
        anim = requestAnimationFrame(step)
      }
      anim = requestAnimationFrame(step)
    }

    /* Satu-satunya tempat keadaan besar/kecil berganti. `keep`: jaga isi tetap diam di layar
       (dipakai snap setelah jari dilepas; tidak dipakai saat memulihkan posisi gulir). */
    const toggle = (c, animate, keep = false) => {
      if (c === collapsed) return
      collapsed = c
      if (!c) pinned = false
      paint(c, animate)
      const hTo = c ? collH : full
      if (animate && !reduce) runAnim(hTo, keep && c, c ? ease : easeOut)
      else {
        stopAnim()
        const y0 = sc.scrollTop
        const hFrom = curH
        const pFrom = curP
        setH(hTo)
        setP(foldOf())
        if (keep && c) sc.scrollTop = keptScroll(y0, (hFrom - hTo) + (pFrom - curP))
      }
    }

    /* Header baru snap setelah jari lepas dan gulir berhenti. */
    const schedule = (ms = SETTLE_MS) => { clearTimeout(settleTimer); settleTimer = setTimeout(settle, ms) }
    const settle = () => {
      if (win && isScrollLocked()) return
      if (mode !== 'snap' || !bigOk || touching || anim) return
      const wait = lockUntil - performance.now()
      if (wait > 0) { schedule(wait + 20); return }
      const c = nextCollapsed(collapsed, sc.scrollTop, true, pinned && !pulled)
      if (c !== collapsed) toggle(c, true, true)
      /* Gerak sempat dihentikan sentuhan di tengah jalan: lanjutkan ke tinggi tujuan. */
      else if (Math.abs(curH - (collapsed ? collH : full)) > 1) runAnim(collapsed ? collH : full, collapsed, collapsed ? ease : easeOut)
    }

    const update = () => {
      if (win && isScrollLocked()) return
      /* Ingat gulir layar ini (mode jendela) supaya kembali ke sini mendarat di tempat yang sama. Dicatat
         DI SINI, bukan saat pindah: setelah isi diganti dokumen sudah menyusut dan gulirnya terjepit. */
      if (win && !arriving) winPos[keyRef.current ?? ''] = sc.scrollTop
      if (pinned && sc.scrollTop > EXPAND_AT) pinned = false
      if (fadeOnly) { follow(); return }
      if (mode !== 'snap' || !bigOk || performance.now() < lockUntil) return
      if (!collapsed) follow()
      /* Header kecil dan gulir (jari masih menempel ATAU luncuran) baru sampai paling atas: langsung
         membesar, tanpa menunggu jari lepas dan tanpa jeda `SETTLE_MS`. Dulu `!touching` menahannya:
         digulir naik sampai mentok terasa tertahan, baru membuka setelah jari dilepas. */
      if (collapsed && !anim && sc.scrollTop <= EXPAND_AT && !(pinned && !pulled)) {
        clearTimeout(settleTimer)
        toggle(false, true)
        return
      }
      if (!touching) schedule()
    }

    const fit = () => {
      full = window.innerHeight <= 700 ? 120 : 196
      setVar('--hf', full + 'px')
      const cur = region.offsetHeight
      /* `fold` diukur dari isinya (bukan pembungkus yang tingginya sedang digerakkan). */
      foldFull = foldInnerRef.current ? foldInnerRef.current.offsetHeight : 0
      if (foldRef.current) setVar('--pf', foldFull + 'px')
      const curFold = foldRef.current ? foldRef.current.offsetHeight : 0
      /* Kelebihan tinggi isi bila area judul dan `fold` penuh dan tanpa ruang tambahan
         (nilainya tidak berubah oleh pemendekan/penutupan/pelipatan/ruang tambahan, jadi tidak
         ada putaran ukur-ulang tanpa henti). */
      const natural = sc.scrollHeight - sc.clientHeight - spacer + (full - cur) + (foldFull - curFold)
      /* Judul berpusat di tengah area penuh; area boleh memendek sampai sedikit
         di bawah dasar judul, tidak lebih, supaya judul tidak ikut bergeser. */
      const pt = padTop()
      const min = Math.min(full, Math.ceil(pt + (full - pt) / 2 + (h1Ref.current?.offsetHeight ?? 42) / 2 + 16))
      /* Mode jendela (tab utama): SATU aturan untuk semua menu. Halaman pendek (akun kosong, Rencana,
         Investasi) tidak boleh jatuh ke 'flat'/'short', karena header jadi tidak pernah mengecil dan tingginya
         ikut berubah saat data masuk. Ruang gulir kurangnya ditambal `spacerFor`, jadi header selalu besar di
         gulir 0 dan langsung mengecil begitu digulir sedikit, sama seperti menu yang isinya panjang. */
      mode = win ? 'snap' : planMode(natural, full, min)
      collH = measureCollH()
      fadeR = fadeRange({ regionTop: regionTopOf(), safeTop: pt, full, h1H: h1Ref.current?.offsetHeight ?? 42 })
      /* `IKUT_GULIR`: header tidak punya dua keadaan. Tinggi area judul tetap penuh dan ikut tergulung bersama
         isi, sementara judul besar memudar dan judul kecil masuk mengikuti gulir (`follow`, hanya variabel CSS,
         tanpa layout). Tanpa snap, tanpa `runAnim`, tanpa menulis `scrollTop`. Cabang snap di bawah tetap ada
         dan hidup lagi bila `IKUT_GULIR` = false. */
      const noRoom = IKUT_GULIR
      bigOk = !noRoom
      fadeOnly = mode === 'snap' && noRoom
      scrollMax = Math.max(0, natural)
      if (noRoom || mode !== 'snap') {
        if (collapsed) toggle(false, false)
        if (!arriving) paint(false, false)
      }
      let h = full
      let p = foldFull
      let pad = 0
      if (mode === 'short') h = full - natural
      else if (mode === 'snap' && !noRoom) { h = collapsed ? collH : full; p = collapsed ? 0 : foldFull; pad = spacerFor(natural, full, collH, foldFull) }
      if (!anim) { setH(h); setP(p) }
      setSpacer(pad)
      /* Diukur setelah tinggi area judul dan `fold` final. Koordinat dokumen: rect + gulir, jadi tidak
         tergantung posisi gulir saat mengukur. 64 = tinggi bilah atas (56) + sedikit napas. */
      foldGoneY = foldFull > 0 && foldRef.current ? foldRef.current.getBoundingClientRect().bottom - scTop() + sc.scrollTop - (pt + 64) : 0
      if (fadeOnly) follow()
    }

    /* Judul kecil di bilah tidak boleh menimpa tombol kanan: sisakan lebarnya. */
    const run = (restore = false) => {
      if (win && isScrollLocked()) {
        /* Awal aplikasi (layar pembuka): body dikunci `fixed` dan scrollY dipaksa
           0, jadi pengukuran `fit` akan salah. Cukup gambar keadaan besar (gulir 0)
           sekali, tanpa mengubah `collapsed` yang sebenarnya. */
        if (bootHold) {
          full = window.innerHeight <= 700 ? 120 : 196
          setVar('--hf', full + 'px')
          collH = collapsedHeight({ hasRow: !!arrowRef.current, dock: dockOf(), safeTop: padTop(), regionTop: 0 })
          paint(false, false)
          setH(full)
          /* `--pf` ikut diisi: tanpa itu fold tergeser turun sebesar tingginya (terpotong) sampai `fit` pertama. */
          const fh = foldInnerRef.current ? foldInnerRef.current.offsetHeight : 0
          if (foldRef.current) setVar('--pf', fh + 'px')
          setP(fh)
        }
        return
      }
      if (anim) return
      bootHold = false
      setVar('--rw', (rightRef.current ? rightRef.current.offsetWidth + 24 : 0) + 'px')
      fit()
      /* Data pertama belum siap: isi masih kosong sehingga ukuran sebenarnya
         belum bisa dipercaya. Tahan header besar penuh; `run(true)`
         setelah data masuk (atau setelah kunci dilepas) yang menentukan keadaan
         sebenarnya. */
      if (win && !readyRef.current) {
        collapsed = false
        pinned = false
        paint(false, false)
        setH(full)
        setP(foldFull)
        return
      }
      /* Pertama kali dipasang / kunci gulir dilepas: ikuti posisi gulir yang dipulihkan, tanpa animasi.
         Di gulir 0 header besar, selain itu kecil (satu aturan untuk panel dan jendela). */
      if (restore && mode === 'snap' && bigOk) {
        toggle(nextCollapsed(collapsed, sc.scrollTop, true), false)
        if (!collapsed) follow()
      }
    }

    /* Pindah menu/lapisan: mendarat di posisi gulir `y` (yang terakhir diingat untuk layar itu, 0 bila
       belum pernah dibuka) dengan header kecil, SEKETIKA: tinggi dan judul langsung di keadaan akhir,
       tanpa animasi. Perpindahannya sudah tertutup geser halaman; menganimasikan tinggi header juga
       membuat dua gerakan bertumpuk dan isi menu baru ikut naik-turun. Animasi tinggi hanya untuk gestur
       gulir di layar yang sama. Dipanggil Dashboard (lewat `viewKey`) pada commit yang sama dengan
       pergantian isi, sebelum paint. */
    const arrive = (y = 0) => {
      if (!win || isScrollLocked()) return
      stopAnim()
      clearTimeout(settleTimer)
      lockUntil = 0
      arriving = true
      fit()
      arriving = false
      /* Keadaan header turunan dari posisi tujuan: kecil bila sudah digulir, besar di paling atas.
         Halaman yang tak punya gulir (flat/short/noRoom) tetap besar, tinggi dari `fit`. */
      const c = mode === 'snap' && bigOk && y > EXPAND_AT
      collapsed = c
      pinned = false
      pulled = false
      paint(c, false)
      /* Tinggi header diset SEBELUM gulir dipulihkan, supaya posisi tidak bergeser oleh perubahan tinggi. */
      if (mode === 'snap' && bigOk) { setH(c ? collH : full); setP(foldOf()) }
      sc.scrollTop = y
      if (fadeOnly) follow()
      schedule()
    }

    /* Jari menempel = gulir biasa, tanpa snap. Begitu jari lepas (atau sentuhan dibatalkan),
       header memeriksa posisinya dan snap setelah gulir berhenti. Di paling atas dan sudah kecil,
       gulir tak bergerak lagi (tak ada kejadian gulir): tarik ke bawah lalu lepas membesarkan header. */
    const onTouchStart = (e) => {
      touching = true
      touchY = e.touches?.[0]?.clientY ?? null
      pulled = false
      clearTimeout(settleTimer)
      if (anim) { stopAnim(); lockUntil = 0 }
    }
    /* Header kecil yang sengaja di paling atas hanya membesar bila ditarik ke bawah; begitu tarikan
       mencapai 14 px ia membesar seketika, tanpa menunggu jari dilepas (di paling atas tak ada kejadian
       gulir yang bisa memicunya). */
    const onTouchMove = (e) => {
      const y = e.touches?.[0]?.clientY
      if (touchY != null && y != null && y - touchY >= 14 && sc.scrollTop <= EXPAND_AT) {
        pulled = true
        if (collapsed && mode === 'snap' && bigOk && !anim && !(win && isScrollLocked()) && performance.now() >= lockUntil) {
          clearTimeout(settleTimer)
          toggle(false, true)
        }
      }
    }
    /* Jari lepas di paling atas dengan header kecil: langsung membesar, tanpa jeda. */
    const onTouchEnd = () => { touching = false; schedule(collapsed && sc.scrollTop <= EXPAND_AT ? 0 : SETTLE_MS) }
    /* Roda tetikus tidak punya "jari": tarik ke atas di paling atas langsung membesarkan. */
    const onWheel = (e) => {
      if (e.deltaY < 0 && collapsed && mode === 'snap' && bigOk && sc.scrollTop <= EXPAND_AT
        && !(win && isScrollLocked()) && performance.now() >= lockUntil) {
        toggle(false, true)
      }
    }
    const pullTarget = win ? document : sc

    runRef.current = run
    run(true)
    arriveRef.current = arrive
    evTarget.addEventListener('scroll', update, { passive: true })
    pullTarget.addEventListener('touchstart', onTouchStart, { passive: true })
    pullTarget.addEventListener('touchmove', onTouchMove, { passive: true })
    pullTarget.addEventListener('touchend', onTouchEnd, { passive: true })
    pullTarget.addEventListener('touchcancel', onTouchEnd, { passive: true })
    pullTarget.addEventListener('wheel', onWheel, { passive: true })
    const onResize = () => run()
    const onUnlock = () => run(true)
    if (win) {
      window.addEventListener('resize', onResize)
      window.addEventListener(SCROLL_UNLOCKED, onUnlock)
    }
    /* Amati SEMUA leluhur sampai scroller, bukan hanya induk langsung: isi
       halaman (mis. daftar wallet yang baru selesai dimuat) sering berada di
       saudara header, bukan di dalam induknya, jadi tinggi induk langsung tidak
       ikut berubah. */
    let raf = 0
    const ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => run()) })
    ro.observe(sc)
    for (let el = root.parentElement; el && el !== sc; el = el.parentElement) ro.observe(el)
    if (foldInnerRef.current) ro.observe(foldInnerRef.current)
    return () => {
      cancelAnimationFrame(raf)
      stopAnim()
      arriveRef.current = null
      runRef.current = null
      clearTimeout(settleTimer)
      evTarget.removeEventListener('scroll', update)
      pullTarget.removeEventListener('touchstart', onTouchStart)
      pullTarget.removeEventListener('touchmove', onTouchMove)
      pullTarget.removeEventListener('touchend', onTouchEnd)
      pullTarget.removeEventListener('touchcancel', onTouchEnd)
      pullTarget.removeEventListener('wheel', onWheel)
      if (win) {
        window.removeEventListener('resize', onResize)
        window.removeEventListener(SCROLL_UNLOCKED, onUnlock)
      }
      ro.disconnect()
      anchored.forEach((el, i) => { el.style.overflowAnchor = prevAnchor[i] })
      host.style.paddingBottom = ''
    }
  }, [windowScroll, !!right])

  /* Pindah menu: dipasang SETELAH efek utama, jadi pada commit yang sama efek utama (bila dipasang ulang)
     sudah siap lebih dulu. */
  useLayoutEffect(() => {
    if (keyRef.current === viewKey) return
    keyRef.current = viewKey
    arriveRef.current?.(winPos[viewKey ?? ''] ?? 0)
  }, [viewKey])

  /* Data pertama baru siap setelah header sempat ditahan kecil: hitung ulang
     keadaan sebenarnya (tanpa animasi). Bila kunci gulir masih aktif, `run`
     mengabaikannya dan `SCROLL_UNLOCKED` yang melanjutkan. */
  const wasReady = useRef(ready)
  useLayoutEffect(() => {
    if (ready && !wasReady.current) runRef.current?.(true)
    wasReady.current = ready
  }, [ready])

  const flat = String(title ?? '').replace('\n', ' ')
  return (
    <div ref={rootRef} data-mini="false" style={{ display: 'contents' }}>
      <header className={'sticky top-0 z-20 h-0 shrink-0 ' + (bleed ? '-mx-3' : '')}>
        <div ref={barRef} className="pointer-events-none absolute inset-x-0 top-0 h-[calc(3.5rem+env(safe-area-inset-top))]">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 -bottom-8"
                style={{
                  opacity: 'var(--bb, 0)',
                  transition: 'var(--bb-t, none)',
                  background: 'linear-gradient(to bottom, var(--base) 0, var(--base) calc(100% - 44px), '
                    + 'color-mix(in srgb, var(--base) 55%, transparent) calc(100% - 22px), transparent 100%)',
                }} />
          <div className="relative mt-[env(safe-area-inset-top)] flex h-14 items-center gap-1 px-2">
            <span aria-hidden="true" className={'min-w-0 flex-1 truncate pr-[var(--rw,0px)] text-left text-[19px] font-bold ' + (left ? 'pl-[72px]' : onBack ? 'pl-[60px]' : 'pl-2')}
                  style={{ opacity: 'var(--tp, 0)', transform: 'translateY(calc((1 - var(--tp, 0)) * 8px * var(--hm, 1)))', transition: 'var(--tp-t, none)' }}>
              {flat}
              {miniSub ? <span className="block truncate text-[12px] font-bold leading-tight">{miniSub}</span> : null}
            </span>
          </div>
        </div>
      </header>

      {/* Tinggi area = `--hh` (bisa memendek); lajur judul di dalamnya selalu setinggi
          area PENUH (`--hf`) dan menempel di atas, jadi pusat judul tidak bergeser
          saat area memendek. */}
      <div ref={regionRef} className={'relative shrink-0 px-4 pt-[env(safe-area-inset-top)]' + (enter ? ' app-rise' : '')} style={{ height: 'var(--hh, 196px)' }}>
        <div className="pointer-events-none absolute inset-x-4 top-0 flex items-center justify-center pt-[env(safe-area-inset-top)]"
             style={{ height: 'var(--hf, 196px)' }}>
          <div ref={h1Ref} className="relative flex w-full min-w-0 flex-col items-center" style={{ opacity: 'var(--bt, 1)', transform: 'translateY(calc((1 - var(--bt, 1)) * -10px * var(--hm, 1))) scale(calc(1 - .06 * (1 - var(--bt, 1)) * var(--hm, 1)))', transition: 'var(--bt-t, none)' }}>
            <h1 className="m-0 min-w-0 max-w-full whitespace-pre-line break-words text-center text-[36px] font-bold leading-[1.15] tracking-tight">
              {title}
            </h1>
            {subtitle ? <p className="absolute left-0 right-0 top-full m-0 mt-1.5 truncate text-center text-[14px] text-muted">{subtitle}</p> : null}
          </div>
        </div>
      </div>

      {(onBack || left || right) && (
        <div ref={arrowRef}
             className={'sticky top-[calc(env(safe-area-inset-top)+6px)] z-30 mb-2 flex h-11 shrink-0 items-center justify-between gap-2 ' + (bleed ? 'mx-2' : 'mx-5') + (enter ? ' app-rise' : '')}>
          {left ?? (onBack
            ? (
              <button type="button" onClick={onBack} aria-label={backLabel}
                      className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink">
                <Icon name={backIcon} size={20} />
              </button>
            )
            : <span aria-hidden="true" />)}
          {right ? <span ref={rightRef} className="relative flex shrink-0 items-center">{right}</span> : null}
        </div>
      )}

      {/* Kolom yang melipat saat header kecil: tinggi `--ph` digerakkan JS; isinya digeser naik sebesar
          kekurangan tinggi (`--ph` - `--pf`) sehingga terpotong di tepi atas pembungkus, tampak meluncur ke
          balik baris aksi, sambil mengecil dan memudar menurut rasio `--pr` (tanpa pudar di tempat).
          `flow-root` supaya margin bawah anaknya ikut terukur. */}
      {fold ? (
        <div ref={foldRef} className={'shrink-0 overflow-hidden' + (enter ? ' app-rise' : '')} style={{ height: 'var(--ph, auto)' }}>
          <div ref={foldInnerRef} className="flow-root origin-top"
               style={{
                 transform: 'translateY(calc(var(--ph, var(--pf, 0px)) - var(--pf, var(--ph, 0px)))) scale(calc(.94 + .06 * var(--pr, 1)))',
                 opacity: 'calc(var(--pr, 1) * var(--pr, 1))',
               }}>
            {fold}
          </div>
        </div>
      ) : null}
    </div>
  )
}
