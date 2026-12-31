/* Efek jelly (kenyal) untuk pil penanda tab saat pilihan berganti: pil memipih
   sekejap di sumbu geraknya, memanjang selama meluncur, lalu meredam ke bentuk
   aslinya. Dipakai bersama SegTabs, Dock, dan Rail.

   Hanya properti `scale` (terpisah dari `transform`), jadi tidak bentrok dengan
   `transform: translate3d(...)` yang menggeser pil. Dijalankan lewat WAAPI:
   durasinya ikut pilihan Animasi (`gerakMs`) dan tidak jalan saat gerak Mati
   (`reduced()`). */

import { gerakMs, reduced } from './gerak.js'

export const JELLY_MS = 560

/* `x` = pil bergeser mendatar (SegTabs, Dock HP); `y` = daftar tegak (Rail).
   Sumbu gerak memipih/memanjang, sumbu lainnya berlawanan (volume tetap terasa). */
const JELLY_X = [
  { scale: '1 1', offset: 0 },
  { scale: '.84 1.09', offset: 0.2 },
  { scale: '1.1 .91', offset: 0.46 },
  { scale: '.96 1.04', offset: 0.68 },
  { scale: '1.02 .99', offset: 0.85 },
  { scale: '1 1', offset: 1 },
]
const JELLY_Y = JELLY_X.map((f) => {
  const [x, y] = f.scale.split(' ')
  return { ...f, scale: `${y} ${x}` }
})

/* Pil yang tujuannya tab paling kiri/kanan: gerak lonjakan (overshoot) dimatikan dan skala melebar ke
   arah dalam (titik tumpu di tepi tabnya), jadi pil tidak pernah menembus jalur/bilahnya.
   `idx` = urutan tab tujuan, `n` = jumlah tab. */
export const EASE_TEPI = 'cubic-bezier(.22, 1, .36, 1)'
export const diTepi = (idx, n) => n > 1 && (idx === 0 || idx === n - 1)
export const titikTumpu = (idx, n) => (n > 1 && idx === 0 ? 'left center' : n > 1 && idx === n - 1 ? 'right center' : 'center')

export function jelly(el, axis = 'x', ms = JELLY_MS, origin = '') {
  if (!el || typeof el.animate !== 'function' || reduced()) return null
  if (origin) el.style.transformOrigin = origin
  const duration = gerakMs(ms)
  if (!(duration > 0)) return null
  return el.animate(axis === 'y' ? JELLY_Y : JELLY_X, { duration, easing: 'ease-out' })
}

/* Pantulan ringan untuk kartu wallet setelah mendarat / kembali ke tempatnya.
   Amplitudonya jauh lebih kecil dari pil (kartu besar), cukup terasa kenyal
   tanpa mengubah letaknya. Sumbu X melebar sedikit, Y menyusut bergantian. */
export const CARD_JELLY_MS = 480
const CARD_JELLY = [
  { scale: '1 1', offset: 0 },
  { scale: '1.03 .975', offset: 0.22 },
  { scale: '.986 1.012', offset: 0.5 },
  { scale: '1.01 .996', offset: 0.76 },
  { scale: '1 1', offset: 1 },
]

export function jellyCard(el, ms = CARD_JELLY_MS) {
  if (!el || typeof el.animate !== 'function' || reduced()) return null
  const duration = gerakMs(ms)
  if (!(duration > 0)) return null
  return el.animate(CARD_JELLY, { duration, easing: 'ease-out' })
}
