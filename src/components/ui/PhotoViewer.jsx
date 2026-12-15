import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from './Icon'
import { lockInput } from '../../lib/view/inputlock'
import { reduced } from '../../lib/view/smooth'
import { gerakMs } from '../../lib/view/gerak'
import { useEscape } from '../../lib/util/escape'

/* Penampil foto profil dengan animasi "menyebar dari foto kecil" ala aplikasi
   iOS. Kartu dirender langsung di posisi akhir (tengah layar, tidak menyentuh
   tepi), lalu dianimasikan mundur ke posisi + ukuran foto bulat 56 px lewat
   WAAPI. Frame pertamanya identik dengan foto kecil karena keduanya kotak
   persegi ber-object-cover dengan radius setengah tinggi (lingkaran sempurna).

   Menutup dianimasikan juga: state `open` boleh sudah `false`, komponen
   memegang sendiri `shown` supaya animasi kebalikan selesai sebelum unmount.
   Back perangkat ditangani `useViewLayer(photoOpen, …)` di Settings; di sini
   tidak menyentuh history sama sekali. */

const DUR_OPEN = gerakMs(420)
const DUR_SCRIM = gerakMs(180)
const DUR_CLOSE = gerakMs(300)
const EASE_OPEN = 'cubic-bezier(.22,.9,.24,1.02)' // sedikit melewati 1 → terasa kenyal
const EASE_CLOSE = 'cubic-bezier(.4,0,.7,1)' // tanpa overshoot saat menutup
const SCRIM_MAX = 'rgb(0 0 0 / 0.45)'

/* `contain` + `label`: dipakai untuk foto yang tidak boleh terpotong (mis. foto struk). Kartu jadi
   persegi panjang, foto ditampilkan utuh, dan radius awal mengikuti foto kecil yang bersudut. */
export default function PhotoViewer({ open, avatar, fromRef, onClose, label = 'Foto profil', contain = false }) {
  const [shown, setShown] = useState(false)
  const [willing, setWilling] = useState(false)
  const cardRef = useRef(null)
  const scrimRef = useRef(null)
  const closeBtnRef = useRef(null)
  const animsRef = useRef([])
  const shownRef = useRef(false)
  const openRef = useRef(open)
  const closeCb = useRef(onClose)

  useEffect(() => { closeCb.current = onClose })

  /* Buka: pastikan overlay ter-render dulu, lalu efek berikutnya mengukur kartu
     (yang sudah di posisi akhir) dan menjalankan animasi dari foto kecil. */
  useLayoutEffect(() => {
    openRef.current = open
    if (open && !shownRef.current) {
      shownRef.current = true
      setShown(true)
    }
  }, [open])

  useLayoutEffect(() => {
    if (!shown) return
    cancelAnims()
    if (openRef.current) openAnim()
    else closeAnim()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, open])

  /* Esc menutup; hanya saat terbuka (bukan sedang animasi tutup). Prioritas 20:
     penampil foto ada di atas panel Profil, jadi Escape tidak ikut menutup panel
     di belakangnya. */
  useEscape(() => closeCb.current(), { active: open, priority: 20 })

  useEffect(() => () => cancelAnims(), [])

  const cancelAnims = () => {
    for (const a of animsRef.current) { try { a.cancel() } catch { /* sudah selesai */ } }
    animsRef.current = []
  }

  /* Ukur kartu di posisi akhir — dipakai buka (menghitung mundur) dan tutup. */
  const spread = (to) => {
    const from = fromRef?.current?.getBoundingClientRect?.()
    if (!from || from.width <= 0 || to.width <= 0) return null
    return {
      dx: from.left + from.width / 2 - (to.left + to.width / 2),
      dy: from.top + from.height / 2 - (to.top + to.height / 2),
      s: from.width / to.width,
    }
  }

  const openAnim = () => {
    const card = cardRef.current
    const scrim = scrimRef.current
    closeBtnRef.current?.focus({ preventScroll: true })
    if (!card || !scrim || reduced() || !avatar) return
    const to = card.getBoundingClientRect() // kartu tidak ditransform: rect = posisi akhir
    const d = spread(to)
    if (!d) return
    setWilling(true)
    const cardAnim = card.animate(
      [
        { transform: `translate(${d.dx}px, ${d.dy}px) scale(${d.s})`, borderRadius: `${contain ? 12 / d.s : to.height / 2}px` },
        { transform: 'none', borderRadius: '28px' },
      ],
      { duration: DUR_OPEN, easing: EASE_OPEN },
    )
    const scrimAnim = scrim.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: DUR_SCRIM, easing: 'ease-out' },
    )
    const btnAnim = closeBtnRef.current
      ? closeBtnRef.current.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DUR_SCRIM, easing: 'ease-out' })
      : null
    animsRef.current = [cardAnim, scrimAnim, btnAnim].filter(Boolean)
    /* Tanpa `fill`: setelah selesai elemen kembali ke gaya statis, yang memang
       kondisi akhir kartu — jadi tidak perlu memegang angka terakhir. */
    cardAnim.finished.then(() => { if (openRef.current) setWilling(false) }).catch(() => { /* dibatalkan */ })
  }

  const closeAnim = () => {
    const card = cardRef.current
    if (!card) { finishClose(); return }
    if (reduced()) { finishClose(); return }
    /* cancelAnims() sudah dijalankan efeknya: kartu statis = posisi akhir. */
    const to = card.getBoundingClientRect()
    const d = spread(to)
    if (!d) { finishClose(); return }
    /* Kartu menyusut 300 ms; scrim di bawahnya sudah tidak menutupi tombol foto
       di kartu identitas, jadi ketukan selama jendela itu harus dibuang. */
    lockInput(DUR_CLOSE + 80)
    setWilling(true)
    /* `fill: forwards` memegang kondisi akhir (kembali jadi lingkaran) sampai
       unmount — supaya tidak ada satu pun frame kartu penuh sebelum hilang. */
    const cardAnim = card.animate(
      [
        { transform: 'none', borderRadius: '28px' },
        { transform: `translate(${d.dx}px, ${d.dy}px) scale(${d.s})`, borderRadius: `${contain ? 12 / d.s : to.height / 2}px` },
      ],
      { duration: DUR_CLOSE, easing: EASE_CLOSE, fill: 'forwards' },
    )
    const scrimAnim = scrimRef.current?.animate(
      [{ opacity: 1 }, { opacity: 0 }],
      { duration: DUR_CLOSE, easing: 'ease-in', fill: 'forwards' },
    )
    const btnAnim = closeBtnRef.current
      ? closeBtnRef.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DUR_CLOSE, easing: 'ease-in', fill: 'forwards' })
      : null
    animsRef.current = [cardAnim, scrimAnim, btnAnim].filter(Boolean)
    cardAnim.finished.then(() => finishClose()).catch(() => { /* dibatalkan (dibuka lagi) */ })
  }

  const finishClose = () => {
    shownRef.current = false
    setWilling(false)
    setShown(false)
    /* Fokus kembali ke tombol foto di kartu identitas. */
    try { fromRef?.current?.focus?.({ preventScroll: true }) } catch { /* abaikan */ }
  }

  if (!shown) return null

  const tutup = () => closeCb.current()

  return (
    <div className="fixed inset-0 z-[55] touch-none overscroll-contain select-none"
         role="dialog" aria-modal="true" aria-label={label}>
      {/* Scrim: hitam transparan + blur 7 px lewat kelas `.scrim`. Yang dianimasikan hanya `opacity`
          (blur tetap), bukan radius blur atau warna, jadi tidak ada hitung ulang blur per frame. */}
      <div ref={scrimRef} onClick={tutup} className="scrim absolute inset-0" style={{ backgroundColor: SCRIM_MAX }} />
      {/* Kartu foto: fixed di tengah lewat inset-0 + margin auto (tidak memakai
          translate, supaya transform bebas untuk animasi). Ukuran diset eksplisit
          karena tingginya sama dengan lebar. */}
      <div ref={cardRef} onClick={tutup}
           className={'absolute inset-0 m-auto cursor-pointer overflow-hidden rounded-card shadow-[0_18px_50px_rgb(0_0_0_/_0.45)] '
             + (contain ? 'bg-black/60' : '')}
           style={{
             width: contain ? 'min(92vw, 26rem)' : 'min(88vw, 20rem)',
             height: contain ? 'min(76dvh, 34rem)' : 'min(88vw, 20rem)',
             willChange: willing ? 'transform' : undefined,
           }}>
        <img src={avatar} alt={contain ? label : ''} referrerPolicy="no-referrer" decoding="async" draggable={false}
             className={'h-full w-full select-none ' + (contain ? 'object-contain' : 'object-cover')} />
      </div>
      <button type="button" ref={closeBtnRef} onClick={tutup} aria-label="Tutup"
              className="absolute grid h-11 w-11 cursor-pointer place-items-center rounded-full text-white/90"
              style={{ top: 'max(0.9rem, env(safe-area-inset-top))', right: 'max(1rem, env(safe-area-inset-right))' }}>
        <Icon name="x" size={22} />
      </button>
    </div>
  )
}
