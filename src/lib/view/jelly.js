/* Efek jelly (kenyal) untuk pil penanda tab saat pilihan berganti. Dipakai
   bersama SegTabs, Dock, dan Rail.

   Satu tempo untuk semua: pil digeser CSS (`.dock-indicator`) dan denyut
   bentuknya lewat WAAPI pada properti `scale` (terpisah dari `transform`).
   Durasinya HARUS sama dengan transisi CSS supaya gerak geser dan denyut
   selesai bersamaan; lihat `GESER_MS` dan `styles/amoled.css`.

   Denyutnya sengaja kecil (maks ±3,5%), tanpa lonjakan besar atau titik tumpu
   di tepi, jadi terasa kenyal tetapi tidak memusingkan. Saat gerak Mati
   (`reduced()`), CSS langsung pindah dan WAAPI tidak dijalankan. */

import { gerakMs, reduced } from './gerak.js'

export const GESER_MS = 380
export const EASE_GESER = 'cubic-bezier(.2, .8, .25, 1)'
export const JELLY_MS = GESER_MS

/* `idx` = urutan tab tujuan, `n` = jumlah tab. Tab paling kiri/kanan memakai
   denyut lebih kecil supaya pil tidak terlihat menembus jalur. */
export const diTepi = (idx, n) => n > 1 && (idx === 0 || idx === n - 1)

const POLA = [
  { scale: '1 1', offset: 0 },
  { scale: '1.035 .972', offset: 0.24 },
  { scale: '.988 1.01', offset: 0.56 },
  { scale: '1.006 .996', offset: 0.8 },
  { scale: '1 1', offset: 1 },
]

/* `axis` = 'x' (Dock, SegTabs) atau 'y' (Rail): sumbu gerak yang melebar,
   sumbu lainnya menyusut sedikit. `tepi` meredam denyutnya. */
const polaPil = (axis, tepi) => {
  const k = tepi ? 0.72 : 1
  return POLA.map((f) => {
    const [x, y] = f.scale.split(' ').map((v) => 1 + (Number(v) - 1) * k)
    return { scale: axis === 'y' ? `${y} ${x}` : `${x} ${y}`, offset: f.offset }
  })
}

/* Satu animasi aktif per pil. Klik cepat berikutnya melanjutkan dari bentuk
   yang sedang terlihat supaya tidak ada lompatan mendadak. */
const aktif = new WeakMap()

function skalaSekarang(el) {
  try {
    const v = getComputedStyle(el).scale
    if (!v || v === 'none') return null
    const [a, b] = v.trim().split(/\s+/).map(Number)
    if (!Number.isFinite(a)) return null
    return [a, Number.isFinite(b) ? b : a]
  } catch { return null }
}

function denyut(el, axis, tepi, ms) {
  if (!el) return null
  const lama = aktif.get(el)
  if (typeof el.animate !== 'function' || reduced()) {
    lama?.cancel()
    aktif.delete(el)
    return null
  }
  const duration = gerakMs(ms)
  if (!(duration > 0)) {
    lama?.cancel()
    aktif.delete(el)
    return null
  }
  const frames = polaPil(axis, tepi)
  if (lama) {
    const cur = skalaSekarang(el)
    lama.cancel()
    if (cur) frames[0] = { scale: `${cur[0]} ${cur[1]}`, offset: 0 }
  }
  const anim = el.animate(frames, { duration, easing: EASE_GESER })
  aktif.set(el, anim)
  const lepas = () => { if (aktif.get(el) === anim) aktif.delete(el) }
  anim.onfinish = lepas
  anim.oncancel = lepas
  return anim
}

export function jelly(el, axis = 'x', ms = JELLY_MS) {
  return denyut(el, axis, false, ms)
}

export function jellyGeser(el, { tepi = false, ms = GESER_MS } = {}) {
  return denyut(el, 'x', tepi, ms)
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
