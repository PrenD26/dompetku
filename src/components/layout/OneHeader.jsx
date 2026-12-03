import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from '../ui/Icon'
import { SCROLL_UNLOCKED, isScrollLocked } from '../../lib/view/scrolllock'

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

   Serah-terima judul MEMUDAR SILANG (crossfade), tidak boleh ada saat judul
   hilang (seperti One UI): judul besar memudar pelan sepanjang jarak gulir
   sampai panah menempel, dan judul kecil (tebal) mulai memudar masuk sebelum
   judul besar habis, jadi di tiap posisi gulir minimal salah satunya masih
   terlihat jelas. Jarak gulir dihitung dari jarak panah sampai menempel, jadi
   tetap berlaku di layar pendek maupun saat area judul dipendekkan. Latar bilah
   punya jendela sendiri (`--bb`) dan baru muncul setelah panah menempel. TIDAK ada garis pemisah (One UI asli
   tidak punya).

   Latar bilah bukan kotak dengan tepi tegas, melainkan gradasi `--base`: opak di
   bagian yang dilewati judul kecil dan tombol, lalu memudar ke transparan sekitar
   32 px di bawahnya. Isi yang tergulir naik jadi larut perlahan, tidak terpotong
   lurus. Tanpa blur: `backdrop-filter` pada kotak bertepi tegas menggambar garis
   potong yang justru mau dihindari.

   Tiga keadaan menurut kelebihan tinggi isi (`natural`), dihitung ulang saat
   tinggi halaman berubah:
   - Tak ada kelebihan: judul penuh, tak ada gulir.
   - Kelebihan kecil (muat bila area judul dipendekkan): area judul dipendekkan
     secukupnya sampai tak ada gulir sama sekali, judul tetap utuh dan tetap di
     tempatnya. Batas pendeknya = judul + sedikit napas di bawahnya.
   - Kelebihan sedang/besar: area judul penuh. Bila jarak gulirnya kurang dari
     jarak panah sampai menempel, ujung bawah halaman diberi ruang kosong
     sebesar kekurangannya, supaya judul kecil selalu sempat muncul dan judul
     tak pernah lenyap di tengah jalan.

   Variabel CSS (`--hh` tinggi area judul, `--bt` opasitas judul besar, `--tp`
   opasitas judul kecil, `--bb` kemunculan latar bilah) ditulis langsung ke DOM, tanpa state.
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
const clamp = (v) => Math.min(1, Math.max(0, v))
/* Pelunakan fade (smoothstep): mulai dan akhirnya landai, bukan garis lurus. */
const ease = (t) => t * t * (3 - 2 * t)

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

    const update = () => {
      if (win && isScrollLocked()) return
      const y = sc.scrollTop
      const r = region.offsetHeight
      const arrow = arrowRef.current
      let tp
      let bt
      let bb
      if (arrow) {
        const dockPx = parseFloat(getComputedStyle(arrow).top)
        const dock = Number.isFinite(dockPx) ? dockPx : padTop() + 6
        const rel = arrow.getBoundingClientRect().top - scTop()
        /* `p` = kemajuan gulir 0..1 sampai panah menempel. Judul besar memudar
           sepanjang p (habis di 0,95); judul kecil mulai masuk di 0,2 dan
           penuh di 0,8. Jumlah opasitas keduanya tidak pernah jatuh di bawah
           sekitar 0,84, jadi judul tidak pernah "hilang". */
        const p = clamp(y / Math.max(1, r - dock))
        bt = 1 - ease(clamp(p / 0.95))
        tp = ease(clamp((p - 0.2) / 0.6))
        bb = clamp(1 - (rel - dock) / 40)
      } else {
        const p = clamp(y / Math.max(1, r * 0.8))
        bt = 1 - ease(clamp(p / 0.95))
        tp = ease(clamp((p - 0.2) / 0.6))
        bb = tp
      }
      root.style.setProperty('--bt', String(bt))
      root.style.setProperty('--tp', String(tp))
      root.style.setProperty('--bb', String(bb))
      if (barRef.current) barRef.current.style.pointerEvents = bb > 0.5 ? 'auto' : 'none'
    }

    const fit = () => {
      const full = window.innerHeight <= 700 ? 120 : 196
      if (root.style.getPropertyValue('--hf') !== full + 'px') root.style.setProperty('--hf', full + 'px')
      const cur = region.offsetHeight
      /* Kelebihan tinggi isi bila area judul penuh dan tanpa ruang tambahan
         (nilainya tidak berubah oleh pemendekan/ruang tambahan, jadi tidak ada
         putaran ukur-ulang tanpa henti). */
      const natural = sc.scrollHeight - sc.clientHeight - spacer + (full - cur)
      /* Judul berpusat di tengah area penuh; area boleh memendek sampai sedikit
         di bawah dasar judul, tidak lebih, supaya judul tidak ikut bergeser. */
      const pt = padTop()
      const min = Math.min(full, Math.ceil(pt + (full - pt) / 2 + (h1Ref.current?.offsetHeight ?? 42) / 2 + 16))
      let want = full
      let pad = 0
      if (natural > 0 && natural <= full - min) {
        /* Kelebihannya kecil: pendekkan area judul sampai tidak perlu gulir. */
        want = full - natural
      } else if (natural > 0) {
        /* Bisa digulir, tapi mungkin kurang dari jarak yang dibutuhkan panah
           untuk menempel di atas. Tanpa ruang tambahan, judul besar memudar
           sementara judul kecil tak pernah muncul (judul "hilang"). Tambah
           ruang kosong di ujung bawah sebesar kekurangannya. */
        const arrow = arrowRef.current
        const dock = arrow ? parseFloat(getComputedStyle(arrow).top) : NaN
        const dist = full - (Number.isFinite(dock) ? dock : padTop() + 6)
        pad = Math.max(0, dist - natural)
      }
      if (Math.abs(want - cur) > 0.5) root.style.setProperty('--hh', want + 'px')
      setSpacer(pad)
    }

    /* Judul kecil di bilah tidak boleh menimpa tombol kanan: sisakan lebarnya. */
    const run = () => {
      if (win && isScrollLocked()) return
      root.style.setProperty('--rw', (rightRef.current ? rightRef.current.offsetWidth + 24 : 0) + 'px')
      fit(); update()
    }
    run()
    evTarget.addEventListener('scroll', update, { passive: true })
    if (win) {
      window.addEventListener('resize', run)
      window.addEventListener(SCROLL_UNLOCKED, run)
    }
    /* Amati SEMUA leluhur sampai scroller, bukan hanya induk langsung: isi
       halaman (mis. daftar wallet yang baru selesai dimuat) sering berada di
       saudara header, bukan di dalam induknya, jadi tinggi induk langsung tidak
       ikut berubah. */
    let raf = 0
    const ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(run) })
    ro.observe(sc)
    for (let el = root.parentElement; el && el !== sc; el = el.parentElement) ro.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      evTarget.removeEventListener('scroll', update)
      if (win) {
        window.removeEventListener('resize', run)
        window.removeEventListener(SCROLL_UNLOCKED, run)
      }
      ro.disconnect()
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
                  background: 'linear-gradient(to bottom, var(--base) 0, var(--base) calc(100% - 44px), '
                    + 'color-mix(in srgb, var(--base) 55%, transparent) calc(100% - 22px), transparent 100%)',
                }} />
          <div className="relative mt-[env(safe-area-inset-top)] flex h-14 items-center gap-1 px-2">
            <span aria-hidden="true" className="min-w-0 flex-1 truncate pl-[60px] pr-[var(--rw,0px)] text-left text-[19px] font-bold"
                  style={{ opacity: 'var(--tp, 0)' }}>
              {flat}
            </span>
          </div>
        </div>
      </header>

      {/* Tinggi area = `--hh` (bisa memendek); lajur judul di dalamnya selalu setinggi
          area PENUH (`--hf`) dan menempel di atas, jadi pusat judul tidak bergeser
          saat area memendek. */}
      <div ref={regionRef} className="relative shrink-0 px-4 pt-[env(safe-area-inset-top)]" style={{ height: 'var(--hh, 196px)' }}>
        <div className="absolute inset-x-4 top-0 flex items-center justify-center pt-[env(safe-area-inset-top)]"
             style={{ height: 'var(--hf, 196px)' }}>
          <div ref={h1Ref} className="relative flex min-w-0 max-w-full flex-col items-center" style={{ opacity: 'var(--bt, 1)' }}>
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
