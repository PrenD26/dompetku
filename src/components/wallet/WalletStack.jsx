import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { reduced } from '../../lib/view/smooth'
import { gerakMs } from '../../lib/view/gerak'
import { jellyCard } from '../../lib/view/jelly'
import { putarKe } from '../../lib/finance/walletKartu'

/* Tumpukan kartu wallet di menu Kekayaan (HP), meniru mockup kekayaan_wallet_stack_redesign.html.

   - Kartu bertumpuk KE ATAS: kartu depan di bawah, dua kartu di belakangnya mengintip di atasnya (makin
     kecil dan makin tinggi). Geser kartu depan ke KIRI = kartu depan melayang ke samping lalu menyelip ke
     paling belakang; geser ke KANAN = kartu paling belakang keluar ke samping lalu mendarat di depan.
     Sengaja horizontal: geseran vertikal di kartu terlalu mudah memicu gulir halaman.
   - Ketuk kartu depan = memutar kartu 3D pada sumbu tegak (sisi belakang berisi grafik saldo). Ketuk lagi =
     balik ke depan.
     Kartu yang bukan di depan tidak bisa diketuk. Kartu otomatis kembali ke sisi depan begitu urutan berubah.
   - Gestur dikunci arahnya (`LOCK_AT`): sentuhan yang mulai mendatar milik kartu SEPENUHNYA. Selama
     terkunci, `touchmove` di-preventDefault (halaman tidak ikut menggulir) dan seluruh wadah bertanda
     `data-no-swipe` (geseran menu di Dashboard tidak pernah mulai dari sini). Sentuhan yang mulai
     menegak dilepas ke browser: halaman menggulir normal dan kartu tidak bergerak.
   - Gerak: selama jari menyeret ke kiri, kartu depan ikut jari (sedikit miring) dan kartu di belakangnya
     perlahan maju ke slot di depannya; menyeret ke kanan, kartu paling belakang mulai menyembul keluar di
     kiri. Dilepas melewati ambang jarak atau kecepatan (flick) = pindah; kalau tidak, kartu kembali dengan
     pegas. Perpindahan berfase (`fly`) dan SELALU terlihat (kartu tidak menghilang): kartu yang keluar
     melayang ke samping di atas tumpukan, lalu turun menyelip ke belakang; kartu yang masuk menyembul ke
     samping dari belakang tumpukan, lalu mendarat di depan dengan pegas. Fase saling menimpa sedikit
     supaya geraknya mengalir. Selama fase berjalan, gestur baru diabaikan.
   - Papan ketik: panah kiri/kanan mengganti kartu, Enter/Spasi membalik. Gerak dikurangi (`reduced()`):
     tanpa fase dan tanpa transisi, kartu langsung pindah.

   `cards` = [{ id, tone, label, front, back }] (`front`/`back` sudah elemen siap-render). `onTop(id)` dipanggil
   tiap kartu depan berganti (termasuk saat pertama dipasang) supaya rincian di bawah tumpukan mengikuti.
   Urutan disimpan di sini (bukan di data): wallet baru masuk di belakang, wallet yang hilang dibuang.

   Memilih kartu dari luar (grid "Tampilkan semua"): `jumpTo` = { id } menjadikan kartu itu kartu depan dengan
   memutar urutan (`putarKe`), sama seperti menggeser berkali-kali, jadi urutan geser tidak berubah. Setelah
   diterapkan, `onJumped()` dipanggil agar pemanggil mengosongkan `jumpTo`. Tidak menyentuh kunci arah gestur. */

const STEP = 14 // px kartu di belakang naik (mengintip di atas kartu depan)
const SHRINK = 0.055 // skala yang hilang per lapis
const LOCK_AT = 8 // px: gerak sejauh ini menentukan arah gestur (mendatar = kartu, menegak = gulir)
const SWIPE_AT = 56 // px: geseran lebih jauh dari ini = ganti kartu
const FLICK_V = 0.5 // px/ms: kibasan secepat ini = ganti kartu walau pendek
const PULL = 150 // px geseran saat kartu belakang sudah penuh maju ke slot depan
const SIDE = 0.8 // bagian lebar kartu yang bergeser ke samping saat melayang
const OUT_MS = gerakMs(250) // kartu depan melayang ke samping
const TUCK_MS = gerakMs(520) // lalu menyelip ke belakang
const PULL_MS = gerakMs(230) // kartu belakang menyembul ke samping
const LAND_MS = gerakMs(540) // lalu mendarat di depan
export const CARD_H = 226 // proporsi kartu debit asli (sekitar 1,59:1) di lebar HP

const EASE_OUT = 'cubic-bezier(.2,.7,.2,1)'
const EASE_SPRING = 'cubic-bezier(.22,1.24,.36,1)'
const SPRING = `transform 480ms ${EASE_SPRING}, opacity 300ms ease`
const T_OUT = `transform ${OUT_MS}ms ${EASE_OUT}, opacity 200ms ease`
const T_TUCK = `transform ${TUCK_MS}ms ${EASE_SPRING}, opacity 300ms ease`
const T_PULL = `transform ${PULL_MS}ms cubic-bezier(.4,0,.2,1), opacity 160ms ease`
const T_LAND = `transform ${LAND_MS}ms ${EASE_SPRING}, opacity 200ms ease`
const SHADOW = '0 -5px 12px -7px rgba(0,0,0,.4), 0 10px 24px -14px rgba(0,0,0,.35)'

/* Putaran ketuk-balik. Easing simetris (titik kontrol saling mencerminkan): tepat di setengah durasi kartu
   berada di 90°, jadi kedipan `DIP` bisa diletakkan di sana tanpa menghitung sudut. Di 90° kartu tegak lurus
   layar dan hanya setipis garis; karena itu pembungkus kartu dipudarkan sebentar (hanya 12% durasi, kartu sudah
   menyempit) lewat WAAPI. Kartu yang mengintip di belakang TETAP terlihat selama putaran, jadi tumpukan tidak
   terasa kosong. */
const FLIP_MS = gerakMs(560)
const EASE_FLIP = 'cubic-bezier(.45,.05,.55,.95)'
const PERSPECTIVE = 1100
const DIP = [{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.44 }, { opacity: 0, offset: 0.5 }, { opacity: 1, offset: 0.56 }, { opacity: 1, offset: 1 }]

/* Semua transform memakai daftar fungsi yang sama (translateX, translateY, rotate, scale) supaya browser
   menginterpolasinya mulus di antara posisi mana pun. Skala berporos di tengah, jadi `slotY` mengimbangi
   penyusutan agar tepi ATAS kartu belakang tepat `STEP` px di atas kartu di depannya. */
const slotY = (p) => -(p * STEP + (CARD_H * p * SHRINK) / 2)
const tf = (x, y, r, s, sy = s) => `translateX(${x}) translateY(${y}px) rotate(${r}deg) scale(${s}, ${sy})`
const slot = (p, x = '0px', r = 0) => tf(x, slotY(p), r, 1 - p * SHRINK)
const side = (dir, p, lift = 0) => tf(`${dir * SIDE * 100}%`, slotY(p) - lift, dir * 8, 1 - p * SHRINK)

export default function WalletStack({ cards, onTop, jumpTo = null, onJumped, label = 'Wallet saya' }) {
  const [order, setOrder] = useState([])
  const [flipped, setFlipped] = useState(null)
  const [drag, setDrag] = useState(null) // { dx } selama jari menyeret kartu depan
  const [seenJump, setSeenJump] = useState(null) // `jumpTo` terakhir yang sudah diterapkan
  const [fly, setFly] = useState(null) // { id, kind: 'out' | 'in', dir, phase, lean }
  const gesture = useRef(null)
  const timers = useRef([])
  const box = useRef(null)
  const dipEls = useRef({}) // id -> pembungkus perspektif (dipudarkan sesaat di 90°)
  const cardEls = useRef({}) // id -> akar kartu (untuk pantulan jelly saat mendarat)
  const prevFlip = useRef(null)
  const prevTop = useRef(null)
  /* Arah pergantian kartu untuk rincian di bawah tumpukan (`onTop(id, dir)`): -1 = geser kiri
     (wallet berikutnya, rincian datang dari kanan), 1 = geser kanan (sebelumnya), 0 = pilihan
     dari grid / pertama kali. Dipakai sekali oleh effect di bawah lalu dikembalikan ke 0. */
  const topDir = useRef(0)

  const ids = cards.map((c) => c.id)
  const byId = new Map(cards.map((c) => [c.id, c]))
  /* Urutan hidup: yang sudah ada dipertahankan, yang baru ditaruh di belakang. */
  const live = [...order.filter((id) => byId.has(id)), ...ids.filter((id) => !order.includes(id))]
  const topId = live[0] ?? null
  /* Layout effect: rincian di bawah kartu sudah milik wallet baru sebelum layar digambar (tanpa kedip). */
  useLayoutEffect(() => {
    onTop?.(topId, topDir.current) // eslint-disable-line react-hooks/exhaustive-deps
    topDir.current = 0
  }, [topId])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const n = live.length
  const has = n > 0
  const calm = reduced()
  const later = (fn, ms) => { timers.current.push(setTimeout(fn, ms)) }

  /* Putaran ketuk-balik/papan ketik: kedip di 90°. Hanya bila kartu depan tetap sama; kalau urutan berubah
     (geser, pilihan dari grid) kartu yang tadi terbalik kembali ke sisi depan seketika saat ia sudah melayang
     pergi, tanpa putaran. */
  useLayoutEffect(() => {
    const before = prevFlip.current
    const sameTop = prevTop.current === topId
    prevFlip.current = flipped
    prevTop.current = topId
    if (calm || !sameTop || before === flipped) return
    const dip = dipEls.current[topId]
    dip?.getAnimations?.().forEach((a) => a.cancel())
    dip?.animate?.(DIP, { duration: FLIP_MS })
  }, [flipped, topId]) // eslint-disable-line react-hooks/exhaustive-deps

  /* Penjaga gulir: begitu gestur terkunci mendatar, browser dilarang menggulir halaman. Harus pendengar
     native non-passive (React memasang `touchmove` sebagai passive, preventDefault-nya diabaikan). */
  useEffect(() => {
    const el = box.current
    if (!el) return
    const hold = (e) => { if (gesture.current?.lock === 1 && e.cancelable) e.preventDefault() }
    el.addEventListener('touchmove', hold, { passive: false })
    return () => el.removeEventListener('touchmove', hold)
  }, [has])

  const commit = (next) => { setOrder(next); setFlipped(null) }
  /* Pilihan dari luar: putar urutan supaya kartu itu di depan (disesuaikan saat render, tanpa kedip satu frame).
     Kartu lain bergerak lewat transisi slot biasa. `jumpTo` objek baru tiap pilihan, jadi memilih kartu yang
     sama dua kali tetap terbaca. */
  if (jumpTo && jumpTo !== seenJump) {
    setSeenJump(jumpTo)
    const next = putarKe(live, jumpTo.id)
    if (next.some((id, i) => id !== live[i])) { topDir.current = 0; commit(next) }
  }
  useEffect(() => { if (jumpTo) onJumped?.() }, [jumpTo]) // eslint-disable-line react-hooks/exhaustive-deps
  /* Kartu depan melayang ke kiri (dir -1), lalu menyelip ke belakang. */
  const forward = () => {
    if (n < 2 || fly) return
    const id = live[0]
    const nextId = live[1]
    topDir.current = -1
    commit([...live.slice(1), id])
    if (calm) return
    setFly({ id, kind: 'out', dir: -1, phase: 'off' })
    /* Menyelip dimulai sebelum kartu berhenti di samping: dua gerak menyambung, bukan dua gerak terpisah. */
    later(() => setFly({ id, kind: 'out', dir: -1, phase: 'tuck' }), OUT_MS - 40)
    later(() => setFly(null), OUT_MS - 40 + TUCK_MS * 0.8)
    /* Kartu yang baru naik ke depan berayun kenyal sedikit saat hampir sampai. */
    later(() => jellyCard(cardEls.current[nextId]), Math.round(OUT_MS * 0.85))
  }
  /* Kartu paling belakang menyembul ke kiri, lalu mendarat di depan. `lean` = seberapa jauh ia sudah
     menyembul saat jari menyeret (0..1), supaya gerak berlanjut dari posisi itu tanpa lompat. */
  const backward = (lean = 0) => {
    if (n < 2 || fly) return
    const id = live[n - 1]
    topDir.current = 1
    commit([id, ...live.slice(0, n - 1)])
    if (calm) return
    setFly({ id, kind: 'in', dir: -1, phase: 'pre', lean })
    /* Dua frame: frame pertama menggambar kartu di posisi awal tanpa transisi, baru berikutnya bergerak. */
    requestAnimationFrame(() => requestAnimationFrame(() => setFly({ id, kind: 'in', dir: -1, phase: 'pull', lean })))
    later(() => {
      setFly({ id, kind: 'in', dir: -1, phase: 'land', lean })
      jellyCard(cardEls.current[id])
    }, PULL_MS - 40)
    later(() => setFly(null), PULL_MS - 40 + LAND_MS * 0.8)
  }
  const flip = () => setFlipped((f) => (f === topId ? null : topId))

  const onDown = (e) => {
    if (fly || (e.button != null && e.button !== 0)) return
    gesture.current = { x0: e.clientX, y0: e.clientY, t0: e.timeStamp, lock: 0 }
  }
  const onMove = (e) => {
    const g = gesture.current
    if (!g) return
    const dx = e.clientX - g.x0
    const dy = e.clientY - g.y0
    if (!g.lock) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < LOCK_AT) return
      /* Tetikus tidak punya gulir sentuh: selalu mendatar. Sentuhan: arah yang lebih jauh yang menang. */
      g.lock = e.pointerType === 'mouse' || Math.abs(dx) > Math.abs(dy) ? 1 : -1
      if (g.lock === 1) e.currentTarget.setPointerCapture?.(e.pointerId)
    }
    if (g.lock === 1 && n > 1) setDrag({ dx })
  }
  const onUp = (e) => {
    const g = gesture.current
    gesture.current = null
    if (!g) return
    const dx = e.clientX - g.x0
    const v = dx / Math.max(1, e.timeStamp - g.t0)
    const lean = Math.min(1, Math.abs(dx) / PULL)
    setDrag(null)
    if (g.lock === 0) { flip(); return }
    if (g.lock !== 1) return
    if (dx < -SWIPE_AT || v < -FLICK_V) forward()
    else if (dx > SWIPE_AT || v > FLICK_V) backward(dx > 0 ? lean : 0)
    else if (Math.abs(dx) > LOCK_AT) jellyCard(cardEls.current[topId], 420)
  }
  const onCancel = () => { gesture.current = null; setDrag(null) }
  const onKey = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); forward() }
    else if (e.key === 'ArrowRight') { e.preventDefault(); backward() }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip() }
  }

  if (n === 0) return null
  const pull = drag ? Math.min(1, Math.abs(drag.dx) / PULL) : 0
  const rise = STEP * Math.min(n - 1, 2) // ruang di atas untuk kartu yang mengintip
  const backSlot = Math.min(n - 1, 2)

  return (
    <div ref={box} data-no-swipe="" style={{ touchAction: 'pan-y' }}>
      {/* `isolate`: z-index kartu (100 sampai 200) berlaku HANYA di dalam tumpukan. Tanpa ini kartu menimpa menu
          profil, tombol Catat, dan lembar (z-45) karena angkanya lebih besar dari semua layer halaman. */}
      <div role="group" aria-label={label} className="relative isolate" style={{ height: CARD_H + rise }}>
        {live.map((id, pos) => {
          const c = byId.get(id)
          const top = pos === 0
          const dragging = top && drag
          const mine = fly && fly.id === id ? fly : null
          const p = Math.min(pos, 2)
          let transform = slot(p)
          let opacity = pos > 2 ? 0 : 1
          let transition = calm ? 'none' : SPRING
          let z = 100 - pos

          if (dragging) {
            /* Sedikit tertarik searah geseran (kenyal): memanjang di sumbu gerak, menyusut di sisi lain. */
            const stretch = Math.min(0.032, Math.abs(drag.dx) / 2600)
            transform = tf(`${drag.dx}px`, 0, drag.dx / (drag.dx < 0 ? 36 : 40), 1 + stretch, 1 - stretch * 0.75)
            opacity = Math.max(0.55, 1 - Math.abs(drag.dx) / 380)
            transition = 'none'
          } else if (drag && drag.dx < 0 && pos > 0) {
            /* Kartu di belakang maju pelan-pelan mengikuti seberapa jauh kartu depan ditarik. */
            transform = slot(Math.max(0, p - pull))
            opacity = pos > 3 ? 0 : pos === 3 ? pull : 1
            transition = 'none'
          } else if (drag && drag.dx > 0 && pos === n - 1 && pos > 0) {
            /* Menyeret ke kanan: kartu paling belakang mulai menyembul keluar di kiri. */
            transform = slot(p, `${-pull * 26}%`, -pull * 4)
            opacity = pos > 2 ? pull : 1
            transition = 'none'
          } else if (mine) {
            if (mine.kind === 'out') {
              if (mine.phase === 'off') { transform = side(mine.dir, 0, 10); opacity = 1; transition = T_OUT; z = 200 }
              else { transition = T_TUCK; z = 100 - pos } // menyelip: turun ke bawah kartu lain, lalu ke slot belakang
            } else if (mine.phase === 'pre') {
              transform = slot(backSlot, `${-mine.lean * 26}%`, -mine.lean * 4)
              opacity = n - 1 > 2 ? mine.lean : 1
              transition = 'none'; z = 1
            } else if (mine.phase === 'pull') {
              transform = side(mine.dir, backSlot); opacity = 1; transition = T_PULL; z = 1
            } else {
              transition = T_LAND; z = 200 // mendarat di slot depan, di atas kartu lain
            }
          }
          const turned = flipped === id
          return (
            <div key={id} ref={(el) => { cardEls.current[id] = el }}
                 {...(top ? {
                   role: 'button', tabIndex: 0,
                   'aria-label': `${c.label}. ${turned ? 'Sisi grafik. Ketuk untuk kembali ke saldo' : 'Ketuk untuk melihat grafik'}${n > 1 ? '. Geser kiri atau kanan untuk ganti wallet' : ''}`,
                   onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onCancel, onKeyDown: onKey,
                 } : { 'aria-hidden': true })}
                 className="absolute inset-x-0 select-none rounded-card text-white outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                 style={{
                   top: rise, height: CARD_H, zIndex: z, transform, opacity, transition,
                   touchAction: top ? 'pan-y' : undefined,
                   pointerEvents: top && !fly ? 'auto' : 'none', cursor: top ? (dragging ? 'grabbing' : 'grab') : undefined,
                   willChange: 'transform',
                 }}>
              {/* Membalik kartu = putaran 3D pada sumbu tegak: pembungkus berperspektif -> kartu berputar
                  (`preserve-3d`) -> dua sisi dengan `backface-visibility: hidden` (belakang sudah diputar 180°).
                  Bayangan ada di tiap SISI (bukan di kartu datar) supaya ikut berputar; kalau tidak, bingkai
                  bayangan kosong tertinggal saat kartu tegak lurus layar. Kartu yang bukan di depan tidak punya
                  transisi putar, jadi kartu yang tadi terbalik langsung kembali ke sisi depan saat melayang pergi. */}
              <div ref={(el) => { dipEls.current[id] = el }} className="relative h-full w-full" style={{ perspective: PERSPECTIVE }}>
                <div className="absolute inset-0"
                     style={{
                       transformStyle: 'preserve-3d',
                       transform: turned ? 'rotateY(180deg)' : 'rotateY(0deg)',
                       transition: calm || !top ? 'none' : `transform ${FLIP_MS}ms ${EASE_FLIP}`,
                     }}>
                  <div aria-hidden={!turned} className="absolute inset-0 overflow-hidden rounded-card p-5"
                       style={{ background: c.tone, boxShadow: SHADOW, transform: 'rotateY(180deg)', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}>
                    {c.back}
                  </div>
                  <div aria-hidden={turned} className="absolute inset-0 flex flex-col overflow-hidden rounded-card p-5"
                       style={{ background: c.tone, boxShadow: SHADOW, backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}>
                    {c.front}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
      {n > 1 && <p className="m-0 mt-2.5 text-center text-[11.5px] text-muted">Geser kartu ke kiri atau kanan untuk ganti wallet</p>}
    </div>
  )
}
