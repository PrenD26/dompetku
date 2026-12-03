import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from '../ui/Icon'
import { SCROLL_UNLOCKED, isScrollLocked } from '../../lib/view/scrolllock'
import { EXPAND_AT, SETTLE_MS, SNAP_LOCK_MS, SNAP_MS, collapsedHeight, keptScroll, nextCollapsed, planMode, spacerFor, titleUnderBar } from '../../lib/view/headerSnap'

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
   - BESAR → KECIL: bila isi sudah digulir turun sedikit saja (> 8 px), area judul menutup
     sendiri (tinggi dianimasikan 500 ms, kurva emphasized Material 3) tanpa perlu digulir sampai habis. Judul
     besar memudar dulu, lalu judul kecil memudar masuk di samping tombol kembali/avatar.
   - KECIL → BESAR: hanya setelah isi sampai paling atas lagi (gulir <= 1 px); tarik ke
     bawah di paling atas juga membesarkannya. Gulir naik di tengah halaman
     tidak membesarkan header.
   Pergantian itu hanya terjadi SETELAH JARI DILEPAS dan gulir berhenti (`SETTLE_MS`, menunggu
   luncuran/momentum). Selama jari menempel, judul dan isi digulir biasa mengikuti jari (tinggi
   area judul tidak berubah, jadi tidak ada lompatan). Hanya bilah atas yang boleh tampil lebih awal
   (judul kecil + latar) begitu judul besar sudah seluruhnya di balik bilah, supaya isi yang lewat di
   bawah tombol tidak telanjang. Saat snap menutup, posisi gulir dikurangi selangkah dengan
   menyusutnya area judul (`keptScroll`), jadi isi yang sudah di bawah judul tetap diam di layar.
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

   Variabel CSS (`--hh` tinggi area judul, `--bt` opasitas judul besar, `--tp` opasitas judul
   kecil, `--bb` latar bilah, serta `--bt-t`/`--tp-t`/`--bb-t` untuk transisinya) ditulis langsung ke DOM, tanpa state.
   Pembungkusnya `display: contents` agar `sticky` menempel terhadap seluruh
   halaman, bukan hanya pembungkus ini.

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
   ini dalam satu waktu: ruang kosong tambahan dipasang di `<body>`. */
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
export default function OneHeader({ title, subtitle = null, onBack, backLabel = 'Kembali', left = null, right = null, bleed = true, windowScroll = false }) {
  const rootRef = useRef(null)
  const barRef = useRef(null)
  const regionRef = useRef(null)
  const h1Ref = useRef(null)
  const arrowRef = useRef(null)
  const rightRef = useRef(null)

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
    const reduce = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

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
    let shown = false /* judul kecil + latar bilah sedang tampil (bisa lebih awal dari `collapsed`) */
    let touching = false
    let settleTimer = 0
    let compRaf = 0
    let full = 196
    let collH = 0
    let lockUntil = 0
    let lockTimer = 0
    const setVar = (k, v) => { if (root.style.getPropertyValue(k) !== v) root.style.setProperty(k, v) }

    const dockOf = () => {
      const arrow = arrowRef.current
      const px = arrow ? parseFloat(getComputedStyle(arrow).top) : NaN
      return Number.isFinite(px) ? px : padTop() + 6
    }
    /* Tinggi area judul saat kecil: baris aksi tepat menempel pada gulir 0. */
    const measureCollH = () => {
      const regionTop = region.getBoundingClientRect().top - scTop() + sc.scrollTop
      return collapsedHeight({ hasRow: !!arrowRef.current, dock: dockOf(), safeTop: padTop(), regionTop })
    }

    /* Judul besar memudar dulu, baru judul kecil masuk (dan sebaliknya): tak pernah menumpuk. */
    const paint = (c, animate) => {
      const a = animate && !reduce
      shown = c
      setVar('--bt', c ? '0' : '1')
      setVar('--tp', c ? '1' : '0')
      setVar('--bb', c ? '1' : '0')
      /* Kurva Material 3: emphasized (.2,0,0,1), decelerate (.05,.7,.1,1) untuk yang masuk,
         accelerate (.3,0,.8,.15) untuk yang keluar. Yang keluar cepat, yang masuk menunggu gerak
         tinggi hampir selesai (fade-through), jadi tidak pernah menumpuk. */
      setVar('--bt-t', a ? (c ? 'opacity 150ms cubic-bezier(.3,0,.8,.15)' : 'opacity 300ms cubic-bezier(.05,.7,.1,1) 200ms') : 'none')
      setVar('--tp-t', a ? (c ? 'opacity 280ms cubic-bezier(.05,.7,.1,1) 220ms' : 'opacity 120ms cubic-bezier(.3,0,.8,.15)') : 'none')
      setVar('--bb-t', a ? (c ? 'opacity 300ms cubic-bezier(.2,0,0,1) 60ms' : 'opacity 200ms cubic-bezier(.2,0,0,1)') : 'none')
      if (barRef.current) barRef.current.style.pointerEvents = c ? 'auto' : 'none'
    }

    /* Selama area judul menyusut, kurangi gulir selangkah dengan penyusutannya supaya isi tidak
       ikut terlempar naik (rAF membaca tinggi yang sedang dianimasikan CSS). */
    const stopComp = () => { cancelAnimationFrame(compRaf); compRaf = 0 }
    const keepView = (y0, hFrom) => {
      stopComp()
      const t0 = performance.now()
      const step = () => {
        const target = keptScroll(y0, hFrom - region.getBoundingClientRect().height)
        if (Math.abs(sc.scrollTop - target) > 0.5) sc.scrollTop = target
        compRaf = performance.now() - t0 < SNAP_MS + 60 ? requestAnimationFrame(step) : 0
      }
      compRaf = requestAnimationFrame(step)
    }

    /* Satu-satunya tempat keadaan besar/kecil berganti. `keep`: jaga isi tetap diam di layar
       (dipakai snap setelah jari dilepas; tidak dipakai saat memulihkan posisi gulir). */
    const toggle = (c, animate, keep = false) => {
      if (c === collapsed) return
      const y0 = sc.scrollTop
      const hFrom = region.getBoundingClientRect().height
      collapsed = c
      const a = animate && !reduce
      region.style.transition = a ? `height ${SNAP_MS}ms cubic-bezier(.2,0,0,1)` : 'none'
      setVar('--hh', (c ? collH : full) + 'px')
      paint(c, animate)
      if (keep && c) {
        if (a) keepView(y0, hFrom)
        else sc.scrollTop = keptScroll(y0, hFrom - collH)
      }
      if (a) {
        lockUntil = performance.now() + SNAP_LOCK_MS
        clearTimeout(lockTimer)
        lockTimer = setTimeout(() => { region.style.transition = 'none'; stopComp(); settle() }, SNAP_LOCK_MS)
      }
    }

    /* Header baru snap setelah jari lepas dan gulir berhenti. */
    const schedule = (ms = SETTLE_MS) => { clearTimeout(settleTimer); settleTimer = setTimeout(settle, ms) }
    const settle = () => {
      if (win && isScrollLocked()) return
      if (mode !== 'snap' || touching) return
      const wait = lockUntil - performance.now()
      if (wait > 0) { schedule(wait + 20); return }
      const c = nextCollapsed(collapsed, sc.scrollTop, true)
      if (c !== collapsed) toggle(c, true, true)
    }

    /* Selama jari menempel / luncuran, hanya bilah atas yang boleh muncul lebih awal. */
    const earlyBar = () => {
      const h1 = h1Ref.current
      const bar = barRef.current
      if (collapsed || !h1 || !bar) return
      const want = titleUnderBar(h1.getBoundingClientRect().bottom, bar.getBoundingClientRect().bottom, shown)
      if (want !== shown) paint(want, true)
    }

    const update = () => {
      if (win && isScrollLocked()) return
      if (mode !== 'snap' || performance.now() < lockUntil) return
      earlyBar()
      if (!touching) schedule()
    }

    const fit = () => {
      full = window.innerHeight <= 700 ? 120 : 196
      setVar('--hf', full + 'px')
      const cur = region.offsetHeight
      /* Kelebihan tinggi isi bila area judul penuh dan tanpa ruang tambahan
         (nilainya tidak berubah oleh pemendekan/penutupan/ruang tambahan, jadi tidak
         ada putaran ukur-ulang tanpa henti). */
      const natural = sc.scrollHeight - sc.clientHeight - spacer + (full - cur)
      /* Judul berpusat di tengah area penuh; area boleh memendek sampai sedikit
         di bawah dasar judul, tidak lebih, supaya judul tidak ikut bergeser. */
      const pt = padTop()
      const min = Math.min(full, Math.ceil(pt + (full - pt) / 2 + (h1Ref.current?.offsetHeight ?? 42) / 2 + 16))
      mode = planMode(natural, full, min)
      collH = measureCollH()
      if (mode !== 'snap' && collapsed) toggle(false, false)
      if (mode !== 'snap' && shown) paint(false, false)
      let h = full
      let pad = 0
      if (mode === 'short') h = full - natural
      else if (mode === 'snap') { h = collapsed ? collH : full; pad = spacerFor(natural, full, collH) }
      setVar('--hh', h + 'px')
      setSpacer(pad)
    }

    /* Judul kecil di bilah tidak boleh menimpa tombol kanan: sisakan lebarnya. */
    const run = (restore = false) => {
      if (win && isScrollLocked()) return
      setVar('--rw', (rightRef.current ? rightRef.current.offsetWidth + 24 : 0) + 'px')
      fit()
      /* Pertama kali dipasang / kunci gulir dilepas: ikuti posisi gulir yang dipulihkan, tanpa animasi. */
      if (restore && mode === 'snap') toggle(nextCollapsed(collapsed, sc.scrollTop, true), false)
    }

    /* Jari menempel = gulir biasa, tanpa snap. Begitu jari lepas (atau sentuhan dibatalkan),
       header memeriksa posisinya dan snap setelah gulir berhenti. Di paling atas dan sudah kecil,
       gulir tak bergerak lagi (tak ada kejadian gulir): tarik ke bawah lalu lepas membesarkan header. */
    const onTouchStart = () => { touching = true; clearTimeout(settleTimer); stopComp() }
    const onTouchEnd = () => { touching = false; schedule() }
    /* Roda tetikus tidak punya "jari": tarik ke atas di paling atas langsung membesarkan. */
    const onWheel = (e) => {
      if (e.deltaY < 0 && collapsed && mode === 'snap' && sc.scrollTop <= EXPAND_AT
        && !(win && isScrollLocked()) && performance.now() >= lockUntil) toggle(false, true)
    }
    const pullTarget = win ? document : sc

    run(true)
    evTarget.addEventListener('scroll', update, { passive: true })
    pullTarget.addEventListener('touchstart', onTouchStart, { passive: true })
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
    return () => {
      cancelAnimationFrame(raf)
      stopComp()
      clearTimeout(lockTimer)
      clearTimeout(settleTimer)
      evTarget.removeEventListener('scroll', update)
      pullTarget.removeEventListener('touchstart', onTouchStart)
      pullTarget.removeEventListener('touchend', onTouchEnd)
      pullTarget.removeEventListener('touchcancel', onTouchEnd)
      pullTarget.removeEventListener('wheel', onWheel)
      if (win) {
        window.removeEventListener('resize', onResize)
        window.removeEventListener(SCROLL_UNLOCKED, onUnlock)
      }
      ro.disconnect()
      anchored.forEach((el, i) => { el.style.overflowAnchor = prevAnchor[i] })
      region.style.transition = ''
      host.style.paddingBottom = ''
    }
  }, [windowScroll, !!right])

  const flat = String(title ?? '').replace('\n', ' ')
  return (
    <div ref={rootRef} style={{ display: 'contents' }}>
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
            <span aria-hidden="true" className="min-w-0 flex-1 truncate pl-[60px] pr-[var(--rw,0px)] text-left text-[19px] font-bold"
                  style={{ opacity: 'var(--tp, 0)', transition: 'var(--tp-t, none)' }}>
              {flat}
            </span>
          </div>
        </div>
      </header>

      {/* Tinggi area = `--hh` (bisa memendek); lajur judul di dalamnya selalu setinggi
          area PENUH (`--hf`) dan menempel di atas, jadi pusat judul tidak bergeser
          saat area memendek. */}
      <div ref={regionRef} className="relative shrink-0 px-4 pt-[env(safe-area-inset-top)]" style={{ height: 'var(--hh, 196px)' }}>
        <div className="pointer-events-none absolute inset-x-4 top-0 flex items-center justify-center pt-[env(safe-area-inset-top)]"
             style={{ height: 'var(--hf, 196px)' }}>
          <div ref={h1Ref} className="relative flex w-full min-w-0 flex-col items-center" style={{ opacity: 'var(--bt, 1)', transition: 'var(--bt-t, none)' }}>
            <h1 className="m-0 min-w-0 max-w-full whitespace-pre-line break-words text-center text-[36px] font-bold leading-[1.15] tracking-tight">
              {title}
            </h1>
            {subtitle ? <p className="absolute left-0 right-0 top-full m-0 mt-1.5 truncate text-center text-[14px] text-muted">{subtitle}</p> : null}
          </div>
        </div>
      </div>

      {(onBack || left || right) && (
        <div ref={arrowRef}
             className={'sticky top-[calc(env(safe-area-inset-top)+6px)] z-30 mb-2 flex h-11 shrink-0 items-center justify-between gap-2 ' + (bleed ? 'mx-2' : 'mx-5')}>
          {left ?? (onBack
            ? (
              <button type="button" onClick={onBack} aria-label={backLabel}
                      className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink">
                <Icon name="chevron-left" size={20} />
              </button>
            )
            : <span aria-hidden="true" />)}
          {right ? <span ref={rightRef} className="relative flex shrink-0 items-center">{right}</span> : null}
        </div>
      )}
    </div>
  )
}
