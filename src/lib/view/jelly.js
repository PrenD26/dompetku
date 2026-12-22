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

export function jelly(el, axis = 'x', ms = JELLY_MS) {
  if (!el || typeof el.animate !== 'function' || reduced()) return null
  const duration = gerakMs(ms)
  if (!(duration > 0)) return null
  return el.animate(axis === 'y' ? JELLY_Y : JELLY_X, { duration, easing: 'ease-out' })
}
