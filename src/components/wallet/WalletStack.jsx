import { useLayoutEffect, useRef, useState } from 'react'
import { reduced } from '../../lib/view/smooth'

/* Tumpukan kartu wallet di menu Kekayaan (HP), meniru mockup kekayaan_wallet_stack_redesign.html.

   - Kartu bertumpuk ke bawah (dua kartu di belakang mengintip, makin kecil). Geser kartu depan ke KIRI =
     kartu depan pindah ke belakang; geser ke KANAN = kartu paling belakang maju ke depan. Sengaja horizontal:
     geseran vertikal di kartu terlalu mudah memicu gulir halaman. Titik di bawah
     juga bisa diketuk untuk melompat ke satu wallet.
   - Ketuk kartu depan = membalik kartu (sisi belakang berisi grafik saldo). Ketuk lagi = balik ke depan.
     Kartu yang bukan di depan tidak bisa diketuk. Kartu otomatis kembali ke sisi depan begitu urutan berubah.
   - Gestur memakai pointer events dan `touch-action: pan-y` di kartu depan: gulir vertikal tetap milik
     browser (halaman menggulir normal, pointercancel membatalkan geseran), gerak horizontal milik kartu.
     `data-no-swipe` mencegah geseran di kartu ikut pindah menu (lib/view/swipe.js).
   - Papan ketik: panah kiri/kanan mengganti kartu, Enter/Spasi membalik.

   `cards` = [{ id, tone, label, front, back }] (`front`/`back` sudah elemen siap-render). `onTop(id)` dipanggil
   tiap kartu depan berganti (termasuk saat pertama dipasang) supaya rincian di bawah tumpukan mengikuti.
   Urutan disimpan di sini (bukan di data): wallet baru masuk di belakang, wallet yang hilang dibuang. */

const STEP = 14 // px kartu di belakang turun
const SHRINK = 0.055 // skala yang hilang per lapis
const FLIP_AT = 6 // px: gerak horizontal lebih kecil dari ini = ketukan
const SWIPE_AT = 50 // px: geseran lebih jauh dari ini = ganti kartu
export const CARD_H = 184
const MAX_DOTS = 8

export default function WalletStack({ cards, onTop, label = 'Wallet saya' }) {
  const [order, setOrder] = useState([])
  const [flipped, setFlipped] = useState(null)
  const [drag, setDrag] = useState(null) // { dy } selama jari menyeret kartu depan
  const gesture = useRef(null)

  const ids = cards.map((c) => c.id)
  const byId = new Map(cards.map((c) => [c.id, c]))
  /* Urutan hidup: yang sudah ada dipertahankan, yang baru ditaruh di belakang. */
  const live = [...order.filter((id) => byId.has(id)), ...ids.filter((id) => !order.includes(id))]
  const topId = live[0] ?? null
  /* Layout effect: rincian di bawah kartu sudah milik wallet baru sebelum layar digambar (tanpa kedip). */
  useLayoutEffect(() => { onTop?.(topId) }, [topId]) // eslint-disable-line react-hooks/exhaustive-deps

  const n = live.length
  const calm = reduced()
  const commit = (next) => { setOrder(next); setFlipped(null) }
  const forward = () => n > 1 && commit([...live.slice(1), live[0]])
  const backward = () => n > 1 && commit([live[n - 1], ...live.slice(0, n - 1)])
  const jump = (id) => {
    const at = live.indexOf(id)
    if (at > 0) commit([...live.slice(at), ...live.slice(0, at)])
  }
  const flip = () => setFlipped((f) => (f === topId ? null : topId))

  const onDown = (e) => {
    if (e.button != null && e.button !== 0) return
    gesture.current = { x0: e.clientX, moved: false }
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
    setDrag(null)
    if (!g.moved) { flip(); return }
    if (dx < -SWIPE_AT) forward()
    else if (dx > SWIPE_AT) backward()
  }
  const onCancel = () => { gesture.current = null; setDrag(null) }
  const onKey = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); forward() }
    else if (e.key === 'ArrowRight') { e.preventDefault(); backward() }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip() }
  }

  if (n === 0) return null
  const slide = (calm ? 'none' : 'transform .32s cubic-bezier(.2,0,0,1), opacity .25s ease')

  return (
    <div>
      <div role="group" aria-label={label} className="relative" style={{ height: CARD_H + STEP * Math.min(n - 1, 2) }}>
        {live.map((id, pos) => {
          const c = byId.get(id)
          const top = pos === 0
          const p = Math.min(pos, 2)
          const dragging = top && drag
          const dx = dragging ? drag.dx : 0
          const transform = dragging
            ? `translateX(${dx}px) rotate(${dx / 40}deg)`
            : `translateY(${p * STEP}px) scale(${1 - p * SHRINK})`
          const opacity = pos > 2 ? 0 : dragging ? Math.max(0.35, 1 - Math.abs(dx) / 260) : 1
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
                   height: CARD_H, zIndex: 10 - pos, transform, opacity, transformOrigin: '50% 100%',
                   transition: dragging ? 'none' : slide, touchAction: top ? 'pan-y' : undefined,
                   pointerEvents: top ? 'auto' : 'none', cursor: top ? (dragging ? 'grabbing' : 'grab') : undefined,
                   perspective: 1000,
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
      {n > 1 && n <= MAX_DOTS && (
        <div className="mt-3 flex items-center justify-center gap-1.5">
          {live.map((id) => {
            const on = id === topId
            return (
              <button key={id} type="button" onClick={() => jump(id)} aria-label={`Buka ${byId.get(id).label}`} aria-current={on || undefined}
                      className="grid h-6 min-w-4 cursor-pointer place-items-center bg-transparent p-0">
                <span className={'block h-1.5 rounded-full bg-[var(--ink)] transition-all ' + (on ? 'w-[18px]' : 'w-1.5 opacity-20')} />
              </button>
            )
          })}
        </div>
      )}
      {n > 1 && <p className="m-0 mt-1 text-center text-[12px] text-muted">Geser kartu ke kiri atau kanan untuk ganti wallet</p>}
    </div>
  )
}
