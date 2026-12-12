import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { reduced } from '../../lib/view/smooth'

/* Tumpukan kartu wallet di menu Kekayaan (HP), meniru mockup kekayaan_wallet_stack_redesign.html.

   - Kartu bertumpuk ke bawah (dua kartu di belakang mengintip, makin kecil). Geser kartu depan ke KIRI =
     kartu depan terbang keluar lalu menyelip ke paling belakang; geser ke KANAN = kartu paling belakang
     masuk dari kiri ke depan. Sengaja horizontal: geseran vertikal di kartu terlalu mudah memicu gulir halaman.
   - Ketuk kartu depan = membalik kartu (sisi belakang berisi grafik saldo). Ketuk lagi = balik ke depan.
     Kartu yang bukan di depan tidak bisa diketuk. Kartu otomatis kembali ke sisi depan begitu urutan berubah.
   - Gerak: selama jari menyeret, kartu depan ikut jari (sedikit miring) dan kartu di belakangnya perlahan
     maju mengisi slot depan. Dilepas melewati ambang jarak atau kecepatan (flick) = pindah; kalau tidak,
     kartu kembali dengan pegas. Perpindahan berfase (`fly`): kartu yang keluar terbang dulu (z-index tetap di
     atas), baru menyelip ke belakang; kartu yang masuk dimulai di luar layar lalu meluncur ke slot depan.
     Slot memakai kurva berlebih sedikit (overshoot) supaya terasa seperti pegas. Selama fase berjalan,
     gestur baru diabaikan.
   - Gestur memakai pointer events dan `touch-action: pan-y` di kartu depan: gulir vertikal tetap milik
     browser (halaman menggulir normal, pointercancel membatalkan geseran), gerak horizontal milik kartu.
     `data-no-swipe` mencegah geseran di kartu ikut pindah menu (lib/view/swipe.js).
   - Papan ketik: panah kiri/kanan mengganti kartu, Enter/Spasi membalik. Gerak dikurangi (`reduced()`):
     tanpa fase dan tanpa transisi, kartu langsung pindah.

   `cards` = [{ id, tone, label, front, back }] (`front`/`back` sudah elemen siap-render). `onTop(id)` dipanggil
   tiap kartu depan berganti (termasuk saat pertama dipasang) supaya rincian di bawah tumpukan mengikuti.
   Urutan disimpan di sini (bukan di data): wallet baru masuk di belakang, wallet yang hilang dibuang. */

const STEP = 14 // px kartu di belakang turun
const SHRINK = 0.055 // skala yang hilang per lapis
const FLIP_AT = 6 // px: gerak horizontal lebih kecil dari ini = ketukan
const SWIPE_AT = 56 // px: geseran lebih jauh dari ini = ganti kartu
const FLICK_V = 0.5 // px/ms: kibasan secepat ini = ganti kartu walau pendek
const PULL = 150 // px geseran saat kartu belakang sudah penuh maju ke slot depan
const OUT_MS = 260 // lama kartu terbang keluar
const SETTLE_MS = 460 // lama kartu menyelip/masuk ke slot
export const CARD_H = 184

const SPRING = 'transform .44s cubic-bezier(.34,1.32,.64,1), opacity .3s ease'
const EXIT = `transform ${OUT_MS}ms cubic-bezier(.4,0,.8,.6), opacity ${OUT_MS}ms ease-in`
const offscreen = (dir) => `translateX(${dir * 115}%) rotate(${dir * 12}deg)`
const slotAt = (p) => `translateY(${p * STEP}px) scale(${1 - p * SHRINK})`

export default function WalletStack({ cards, onTop, label = 'Wallet saya' }) {
  const [order, setOrder] = useState([])
  const [flipped, setFlipped] = useState(null)
  const [drag, setDrag] = useState(null) // { dx } selama jari menyeret kartu depan
  const [fly, setFly] = useState(null) // { id, kind: 'out' | 'in', dir, phase }
  const gesture = useRef(null)
  const timers = useRef([])

  const ids = cards.map((c) => c.id)
  const byId = new Map(cards.map((c) => [c.id, c]))
  /* Urutan hidup: yang sudah ada dipertahankan, yang baru ditaruh di belakang. */
  const live = [...order.filter((id) => byId.has(id)), ...ids.filter((id) => !order.includes(id))]
  const topId = live[0] ?? null
  /* Layout effect: rincian di bawah kartu sudah milik wallet baru sebelum layar digambar (tanpa kedip). */
  useLayoutEffect(() => { onTop?.(topId) }, [topId]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const n = live.length
  const calm = reduced()
  const later = (fn, ms) => { timers.current.push(setTimeout(fn, ms)) }

  const commit = (next) => { setOrder(next); setFlipped(null) }
  /* Kartu depan keluar ke kiri (dir -1) lalu menyelip ke belakang. */
  const forward = () => {
    if (n < 2 || fly) return
    const id = live[0]
    commit([...live.slice(1), id])
    if (calm) return
    setFly({ id, kind: 'out', dir: -1, phase: 'off' })
    later(() => setFly({ id, kind: 'out', dir: -1, phase: 'tuck' }), OUT_MS)
    later(() => setFly(null), OUT_MS + SETTLE_MS)
  }
  /* Kartu paling belakang masuk dari kiri ke depan. */
  const backward = () => {
    if (n < 2 || fly) return
    const id = live[n - 1]
    commit([id, ...live.slice(0, n - 1)])
    if (calm) return
    setFly({ id, kind: 'in', dir: -1, phase: 'pre' })
    /* Dua frame: frame pertama menggambar kartu di luar layar tanpa transisi, baru berikutnya meluncur. */
    requestAnimationFrame(() => requestAnimationFrame(() => setFly({ id, kind: 'in', dir: -1, phase: 'go' })))
    later(() => setFly(null), SETTLE_MS + 60)
  }
  const flip = () => setFlipped((f) => (f === topId ? null : topId))

  const onDown = (e) => {
    if (fly || (e.button != null && e.button !== 0)) return
    gesture.current = { x0: e.clientX, t0: e.timeStamp, moved: false }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onMove = (e) => {
    const g = gesture.current
    if (!g) return
    const dx = e.clientX - g.x0
    if (!g.moved && Math.abs(dx) < FLIP_AT) return
    g.moved = true
    if (n > 1) setDrag({ dx })
  }
  const onUp = (e) => {
    const g = gesture.current
    gesture.current = null
    if (!g) return
    const dx = e.clientX - g.x0
    const v = dx / Math.max(1, e.timeStamp - g.t0)
    setDrag(null)
    if (!g.moved) { flip(); return }
    if (dx < -SWIPE_AT || v < -FLICK_V) forward()
    else if (dx > SWIPE_AT || v > FLICK_V) backward()
  }
  const onCancel = () => { gesture.current = null; setDrag(null) }
  const onKey = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); forward() }
    else if (e.key === 'ArrowRight') { e.preventDefault(); backward() }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip() }
  }

  if (n === 0) return null
  const pull = drag ? Math.min(1, Math.abs(drag.dx) / PULL) : 0

  return (
    <div>
      <div role="group" aria-label={label} className="relative" style={{ height: CARD_H + STEP * Math.min(n - 1, 2) }}>
        {live.map((id, pos) => {
          const c = byId.get(id)
          const top = pos === 0
          const dragging = top && drag
          const mine = fly && fly.id === id ? fly : null
          const p = Math.min(pos, 2)
          let transform = slotAt(p)
          let opacity = pos > 2 ? 0 : 1
          let transition = calm ? 'none' : SPRING
          let z = 10 - pos

          if (dragging) {
            transform = `translateX(${drag.dx}px) rotate(${drag.dx / 40}deg)`
            opacity = Math.max(0.4, 1 - Math.abs(drag.dx) / 320)
            transition = 'none'
          } else if (drag && pos > 0) {
            /* Kartu di belakang maju pelan-pelan mengikuti seberapa jauh kartu depan ditarik. */
            transform = slotAt(Math.max(0, p - pull))
            opacity = pos > 3 ? 0 : pos === 3 ? pull : pos > 2 ? 0 : 1
            transition = 'none'
          } else if (mine) {
            if (mine.kind === 'out' && mine.phase === 'off') {
              transform = offscreen(mine.dir); opacity = 0; transition = EXIT; z = 30
            } else if (mine.kind === 'in' && mine.phase === 'pre') {
              transform = offscreen(mine.dir); opacity = 0; transition = 'none'; z = 30
            } else if (mine.kind === 'in') {
              z = 30 // meluncur ke slot depan di atas kartu lain
            }
          }
          const turned = flipped === id
          return (
            <div key={id}
                 {...(top ? {
                   role: 'button', tabIndex: 0, 'data-no-swipe': '',
                   'aria-label': `${c.label}. ${turned ? 'Sisi grafik. Ketuk untuk kembali ke saldo' : 'Ketuk untuk melihat grafik'}${n > 1 ? '. Geser kiri atau kanan untuk ganti wallet' : ''}`,
                   onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onCancel, onKeyDown: onKey,
                 } : { 'aria-hidden': true })}
                 className="absolute inset-x-0 top-0 select-none rounded-card text-white outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                 style={{
                   height: CARD_H, zIndex: z, transform, opacity, transformOrigin: '50% 100%', transition,
                   touchAction: top ? 'pan-y' : undefined,
                   pointerEvents: top && !fly ? 'auto' : 'none', cursor: top ? (dragging ? 'grabbing' : 'grab') : undefined,
                   perspective: 1000, willChange: 'transform',
                 }}>
              <div className="relative h-full w-full"
                   style={{ transformStyle: 'preserve-3d', transform: `rotateY(${turned ? 180 : 0}deg)`, transition: calm ? 'none' : 'transform .5s cubic-bezier(.2,0,0,1)' }}>
                <div className="absolute inset-0 flex flex-col rounded-card p-5 [backface-visibility:hidden] [-webkit-backface-visibility:hidden]"
                     style={{ background: c.tone }}>
                  {c.front}
                </div>
                <div className="absolute inset-0 rounded-card p-5 [backface-visibility:hidden] [-webkit-backface-visibility:hidden]"
                     style={{ background: c.tone, transform: 'rotateY(180deg)' }}>
                  {c.back}
                </div>
              </div>
            </div>
          )
        })}
      </div>
      {n > 1 && <p className="m-0 mt-3 text-center text-[12px] text-muted">Geser kartu ke kiri atau kanan untuk ganti wallet</p>}
    </div>
  )
}
