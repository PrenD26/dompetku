import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { InStack, reduced } from '../../lib/view/smooth'
import { gerakMs } from '../../lib/view/gerak'
import { jellyCard } from '../../lib/view/jelly'

/* Widget bertumpuk di Ringkasan: semua kartu menempati satu slot, berlapis seperti tumpukan wallet.
   Tepi atas dua kartu di belakang mengintip di atas kartu depan.

   - Geser ke KIRI: kartu depan menyingkir ke samping lalu mundur ke paling belakang; kartu di belakangnya maju.
   - Geser ke KANAN: kartu paling belakang keluar ke samping lalu maju ke depan.
   - Arah dikunci di `LOCK_AT`: sentuhan menegak tetap menggulir halaman; ketukan tetap sampai ke widget.
     `data-no-swipe` mencegah geseran ini ikut memindah menu.
   - Tinggi wadah mengikuti tinggi asli kartu depan; kartu belakang dipotong setinggi itu.
   - Kenyal seperti geseran wallet: kartu memanjang saat ditarik dan memantul saat mendarat.
   - Gerak dikurangi (`reduced()`): kartu langsung berganti.
   - `slides`: [{ id, label, node }]. */

const STEP = 9 // px tiap lapis mengintip di atas
const SHRINK = 0.05 // skala yang hilang per lapis
const LOCK_AT = 8
const SWIPE_AT = 48
const FLICK_V = 0.45 // px/ms
const PULL = 140 // px geseran sampai kartu belakang penuh maju
const OUT_MS = gerakMs(220)
const BACK_MS = gerakMs(440)
const EASE = 'cubic-bezier(.22,1.12,.36,1)'
const MOVE = `transform ${BACK_MS}ms ${EASE}, opacity 260ms ease, height 260ms ease`
const OUT = `transform ${OUT_MS}ms cubic-bezier(.3,.6,.3,1), opacity ${OUT_MS}ms ease`

/* Skala berporos di tepi atas, jadi tepi kartu belakang tepat `STEP` px di atas kartu di depannya. */
const slot = (p) => `translateX(0px) translateY(${-p * STEP}px) rotate(0deg) scale(${1 - p * SHRINK})`
const aside = (p) => `translateX(-72%) translateY(${-p * STEP}px) rotate(-6deg) scale(${1 - p * SHRINK})`

export default function CardStack({ slides, label = 'Tumpukan kartu' }) {
  const [order, setOrder] = useState([])
  const [drag, setDrag] = useState(0)
  const [fly, setFly] = useState(null) // { id, kind: 'out' | 'in', phase: 1 | 2 }
  const [height, setH] = useState(0)
  const box = useRef(null)
  const inner = useRef({})
  const cards = useRef({}) // id -> akar kartu (untuk pantulan jelly saat mendarat)
  const gesture = useRef(null)
  const swiped = useRef(false)
  const timers = useRef([])

  const byId = new Map(slides.map((s) => [s.id, s]))
  const ids = slides.map((s) => s.id)
  const live = [...order.filter((id) => byId.has(id)), ...ids.filter((id) => !order.includes(id))]
  const n = live.length
  const topId = live[0]
  const rise = STEP * Math.min(n - 1, 2)

  useLayoutEffect(() => {
    const el = inner.current[topId]
    if (!el) return undefined
    const measure = () => setH(el.offsetHeight)
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [topId])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  /* Harus pendengar native non-passive supaya preventDefault berlaku. */
  useEffect(() => {
    const el = box.current
    if (!el) return undefined
    const hold = (e) => { if (gesture.current?.lock === 1 && e.cancelable) e.preventDefault() }
    el.addEventListener('touchmove', hold, { passive: false })
    return () => el.removeEventListener('touchmove', hold)
  }, [])

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms))
  const turn = (dir) => {
    if (n < 2 || fly) return
    const next = dir > 0 ? [...live.slice(1), topId] : [live[n - 1], ...live.slice(0, n - 1)]
    const id = dir > 0 ? topId : live[n - 1]
    if (reduced()) { setOrder(next); return }
    const kind = dir > 0 ? 'out' : 'in'
    /* Fase 1: kartu yang pindah menyingkir ke samping. Fase 2: urutan berganti, ia ke tempat barunya. */
    setFly({ id, kind, phase: 1 })
    later(() => { setOrder(next); setFly({ id, kind, phase: 2 }) }, OUT_MS)
    later(() => setFly(null), OUT_MS + BACK_MS)
    /* Kartu yang naik ke depan memantul saat hampir sampai. */
    const front = next[0]
    later(() => jellyCard(cards.current[front]), OUT_MS + Math.round(BACK_MS * (kind === 'out' ? 0.3 : 0.5)))
  }

  const onDown = (e) => {
    swiped.current = false
    if (n < 2 || fly || (e.button != null && e.button !== 0)) return
    gesture.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, lock: 0 }
  }
  const onMove = (e) => {
    const g = gesture.current
    if (!g) return
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    if (!g.lock) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < LOCK_AT) return
      g.lock = Math.abs(dx) > Math.abs(dy) ? 1 : -1
      if (g.lock === 1) e.currentTarget.setPointerCapture?.(e.pointerId)
    }
    if (g.lock === 1) { swiped.current = true; setDrag(dx) }
  }
  const onUp = (e) => {
    const g = gesture.current
    gesture.current = null
    setDrag(0)
    if (!g || g.lock !== 1) return
    const dx = e.clientX - g.x
    const v = dx / Math.max(1, e.timeStamp - g.t)
    if (dx < -SWIPE_AT || v < -FLICK_V) turn(1)
    else if (dx > SWIPE_AT || v > FLICK_V) turn(-1)
    else jellyCard(cards.current[topId], 420)
  }
  const onKey = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); turn(1) }
    else if (e.key === 'ArrowRight') { e.preventDefault(); turn(-1) }
  }

  const pull = Math.min(1, Math.abs(drag) / PULL)

  return (
    <div ref={box} role="group" aria-roledescription="carousel" aria-label={label} data-no-swipe=""
         className="relative isolate w-full min-w-0 max-w-full select-none" style={{ paddingTop: rise, touchAction: 'pan-y' }}
         onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
         onPointerCancel={() => { gesture.current = null; setDrag(0) }} onKeyDown={onKey}
         onClickCapture={(e) => { if (swiped.current) { e.preventDefault(); e.stopPropagation(); swiped.current = false } }}>
      <div className="relative" style={{ height: height || undefined, transition: 'height 260ms ease' }}>
        {/* Urutan DOM tetap (urutan `slides`) supaya transisi tidak putus saat urutan tumpukan berganti. */}
        {ids.map((id) => {
          const pos = live.indexOf(id)
          const top = pos === 0
          const p = Math.min(pos, 2)
          const mine = fly?.id === id ? fly : null
          let transform = slot(p)
          let opacity = pos > 2 ? 0 : 1
          let transition = reduced() ? 'none' : MOVE
          let z = 100 - pos
          if (drag && top) {
            const stretch = Math.min(0.032, Math.abs(drag) / 2600)
            transform = `translateX(${drag < 0 ? drag : drag * 0.2}px) translateY(0px) rotate(${drag < 0 ? drag / 40 : 0}deg) scale(${1 + stretch}, ${1 - stretch * 0.75})`
            transition = 'none'
          } else if (drag < 0 && pos > 0) {
            transform = slot(Math.min(2, Math.max(0, pos - pull))) // kartu belakang ikut maju
            transition = 'none'
          } else if (drag > 0 && pos === n - 1) {
            transform = `translateX(${-pull * 26}%) translateY(${-p * STEP}px) rotate(${-pull * 4}deg) scale(${1 - p * SHRINK})`
            opacity = 1
            transition = 'none'
          }
          if (mine?.phase === 1) {
            transform = aside(mine.kind === 'out' ? 0 : p)
            opacity = 1
            transition = OUT
            if (mine.kind === 'out') z = 200
          } else if (mine?.phase === 2) {
            z = mine.kind === 'out' ? 1 : 200
          }
          return (
            <div key={id} ref={(el) => { cards.current[id] = el }} role="group" aria-roledescription="slide" aria-label={`${ids.indexOf(id) + 1} dari ${n}: ${byId.get(id).label}`}
                 aria-hidden={!top || undefined} inert={!top || undefined}
                 className="absolute inset-x-0 top-0 overflow-hidden rounded-[var(--radius-card)] bg-[var(--surface)]"
                 style={{
                   height: height || undefined, zIndex: z, transform, opacity, transition, transformOrigin: '50% 0',
                   boxShadow: '0 -3px 10px -6px rgba(0,0,0,.45)', willChange: 'transform',
                 }}>
              <div ref={(el) => { inner.current[id] = el }} className="flow-root [&>*]:!mt-0">
                <InStack.Provider value>{byId.get(id).node}</InStack.Provider>
              </div>
              {/* Peredup lapisan belakang supaya tepinya terbaca di latar halaman. */}
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[var(--ink)]"
                    style={{ opacity: top ? 0 : 0.07 * p, transition: 'opacity 260ms ease' }} />
            </div>
          )
        })}
      </div>
    </div>
  )
}
