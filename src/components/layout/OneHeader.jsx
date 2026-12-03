import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from '../ui/Icon'

/* Kepala halaman gaya One UI untuk SEMUA panel layar penuh (Kelola dan
   sub-halamannya, Profil, Pencarian, Arus kas, Tambah investasi, dst.).

   Susunannya (dari atas ke bawah, semuanya ikut tergulir kecuali bilah):
   1. Bilah atas: `sticky`, tapi tingginya 0 di alur, jadi TIDAK memakan ruang.
      Isinya hanya judul kecil (dan latar) yang menumpuk di atas area judul.
   2. Area judul: judul besar 36 px (+ `subtitle` kecil bila ada), di
      tengah-tengah antara TEPI ATAS LAYAR dan baris aksi (bukan di bawah bilah).
   3. Baris aksi: SATU baris `sticky` di alur, tepat di batas viewing area dan
      interaction area. Kiri: panah kembali (`onBack`) atau node `left`; kanan:
      node `right`. Baris ini ikut tergulir naik lalu menempel di atas, jadi
      panah dan tombol kanan selalu sebaris dan tidak ada yang dobel.

   Judul kecil memudar masuk saat panah mendekati posisi menempelnya; judul
   besar memudar lebih dulu supaya tidak terpotong di bawah bilah. Latar bilah
   hanya muncul setelah panah menempel. TIDAK ada garis pemisah (One UI asli
   tidak punya).

   Tiga keadaan menurut kelebihan tinggi isi (`natural`), dihitung ulang saat
   tinggi halaman berubah:
   - Tak ada kelebihan: judul penuh, tak ada gulir.
   - Kelebihan kecil (muat bila area judul dipendekkan): area judul dipendekkan
     secukupnya sampai tak ada gulir sama sekali, judul tetap utuh.
   - Kelebihan sedang/besar: area judul penuh. Bila jarak gulirnya kurang dari
     jarak panah sampai menempel, ujung bawah halaman diberi ruang kosong
     sebesar kekurangannya, supaya judul kecil selalu sempat muncul dan judul
     tak pernah lenyap di tengah jalan.

   Variabel CSS (`--hh` tinggi area judul, `--bt` opasitas judul besar, `--tp`
   kemunculan judul kecil + latar bilah) ditulis langsung ke DOM, tanpa state.
   Pembungkusnya `display: contents` agar `sticky` menempel terhadap seluruh
   halaman, bukan hanya pembungkus ini.

   `bleed`: bilah menembus margin samping 12 px milik bingkai (KelolaFrame,
   Profil). Matikan bila induknya tidak punya margin itu (Tambah investasi).

   `windowScroll`: halaman digulir oleh jendela (tab utama di Dashboard), bukan
   oleh panel yang punya scroller sendiri. Tanpa ini efek dimatikan bila tak
   ada scroller (perilaku lama untuk panel). Pasang hanya SATU OneHeader mode
   ini dalam satu waktu: ruang kosong tambahan dipasang di `<body>`. */
export const ONEUI = { side: 'px-3', bleed: '-mx-3', card: 'rounded-card' }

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
      const y = sc.scrollTop
      const r = region.offsetHeight
      const arrow = arrowRef.current
      let tp
      if (arrow) {
        const dock = parseFloat(getComputedStyle(arrow).top)
        const rel = arrow.getBoundingClientRect().top - scTop()
        tp = clamp(1 - (rel - (Number.isFinite(dock) ? dock : padTop() + 6)) / 40)
      } else {
        tp = clamp((y - r * 0.5) / (r * 0.3))
      }
      root.style.setProperty('--bt', String(clamp(1 - y / (r * 0.45))))
      root.style.setProperty('--tp', String(tp))
      if (barRef.current) barRef.current.style.pointerEvents = tp > 0.5 ? 'auto' : 'none'
    }

    const fit = () => {
      const full = window.innerHeight <= 700 ? 120 : 196
      const cur = region.offsetHeight
      /* Kelebihan tinggi isi bila area judul penuh dan tanpa ruang tambahan
         (nilainya tidak berubah oleh pemendekan/ruang tambahan, jadi tidak ada
         putaran ukur-ulang tanpa henti). */
      const natural = sc.scrollHeight - sc.clientHeight - spacer + (full - cur)
      const min = padTop() + (h1Ref.current?.offsetHeight ?? 42) + 36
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
      root.style.setProperty('--rw', (rightRef.current ? rightRef.current.offsetWidth + 24 : 0) + 'px')
      fit(); update()
    }
    run()
    evTarget.addEventListener('scroll', update, { passive: true })
    if (win) window.addEventListener('resize', run)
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
      if (win) window.removeEventListener('resize', run)
      ro.disconnect()
      host.style.paddingBottom = ''
    }
  }, [windowScroll, !!right])

  const flat = String(title ?? '').replace('\n', ' ')
  return (
    <div ref={rootRef} style={{ display: 'contents' }}>
      <header className={'sticky top-0 z-20 h-0 shrink-0 ' + (bleed ? '-mx-3' : '')}>
        <div ref={barRef} className="pointer-events-none absolute inset-x-0 top-0 h-[calc(3.5rem+env(safe-area-inset-top))]">
          <span aria-hidden="true" className="absolute inset-0 bg-[var(--base)]"
                style={{ opacity: 'calc(var(--tp, 0) * 0.94)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' }} />
          <div className="relative mt-[env(safe-area-inset-top)] flex h-14 items-center gap-1 px-2">
            <span aria-hidden="true" className="min-w-0 flex-1 truncate pl-[60px] pr-[var(--rw,0px)] text-left text-[19px] font-semibold"
                  style={{ opacity: 'var(--tp, 0)' }}>
              {flat}
            </span>
          </div>
        </div>
      </header>

      <div ref={regionRef} className="flex shrink-0 items-center justify-center px-4 pt-[env(safe-area-inset-top)]"
           style={{ height: 'var(--hh, 196px)' }}>
        <div ref={h1Ref} className="flex min-w-0 max-w-full flex-col items-center" style={{ opacity: 'var(--bt, 1)' }}>
          <h1 className="m-0 min-w-0 max-w-full whitespace-pre-line break-words text-center text-[36px] font-normal leading-[1.15] tracking-tight">
            {title}
          </h1>
          {subtitle ? <p className="m-0 mt-1.5 max-w-full truncate text-center text-[14px] text-muted">{subtitle}</p> : null}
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
