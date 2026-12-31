/* Efek jelly (kenyal) untuk pil penanda tab saat pilihan berganti. Dipakai
   bersama SegTabs, Dock, dan Rail.

   Satu tempo untuk semua: pil digeser CSS (`.dock-indicator`) dan bentuknya
   memulur lewat WAAPI pada properti `scale` (terpisah dari `transform`).
   Durasinya HARUS sama dengan transisi CSS supaya gerak geser dan mulur selesai
   bersamaan; lihat `GESER_MS` dan `styles/amoled.css`.

   Bentuknya melar ke arah tujuan: titik tumpu di sisi belakang gerakan, jadi
   sisi depan memanjang dulu lalu menyusut sedikit dan mengendap. Untuk tab
   paling tepi titik tumpunya di sisi tepi tab itu sendiri supaya mulurnya
   selalu ke dalam dan tidak menembus jalur. Saat gerak Mati (`reduced()`),
   CSS langsung pindah dan WAAPI tidak dijalankan. */

import { gerakMs, reduced } from './gerak.js'

export const GESER_MS = 380
export const EASE_GESER = 'cubic-bezier(.2, .8, .25, 1)'
export const JELLY_MS = GESER_MS

/* `idx` = urutan tab tujuan, `n` = jumlah tab. Tab paling kiri/kanan memakai
   mulur lebih kecil supaya pil tidak terlihat menembus jalur. */
export const diTepi = (idx, n) => n > 1 && (idx === 0 || idx === n - 1)

/* Amplitudo sepanjang sumbu gerak (`along`) dan sumbu silang (`cross`).
   Rail (sumbu Y) lebih kecil karena pilnya lebar: memendek sedikit saja sudah
   terlihat. */
const AMP = {
  x: { along: 0.12, cross: 0.065 },
  y: { along: 0.10, cross: 0.04 },
}

const bulat = (v) => Math.round(v * 1e4) / 1e4

/* Titik tumpu skala mengikuti arah gerak: bergerak maju (ke kanan/bawah) →
   menempel di sisi belakang (kiri/atas) agar memulur ke depan. Di tab tepi,
   titik tumpu pindah ke sisi tepi tujuan supaya memulur ke dalam wadah. */
function originPil(axis, { tepi, dir }) {
  const maju = dir >= 0
  if (axis === 'y') {
    if (tepi) return maju ? 'center bottom' : 'center top'
    return maju ? 'center top' : 'center bottom'
  }
  if (tepi) return maju ? 'right center' : 'left center'
  return maju ? 'left center' : 'right center'
}

function polaPil(axis, { tepi }) {
  const { along, cross } = AMP[axis] || AMP.x
  const k = tepi ? 0.82 : 1
  const a = along * k
  const c = cross * k
  const langkah = [
    { offset: 0, along: 1, cross: 1 },
    { offset: 0.22, along: 1 + a, cross: 1 - c },
    { offset: 0.54, along: 1 - a * 0.3, cross: 1 + c * 0.35 },
    { offset: 0.82, along: 1 + a * 0.16, cross: 1 - c * 0.15 },
    { offset: 1, along: 1, cross: 1 },
  ]
  return langkah.map((f) => {
    const [sx, sy] = axis === 'y' ? [f.cross, f.along] : [f.along, f.cross]
    return { scale: `${bulat(sx)} ${bulat(sy)}`, offset: f.offset }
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

function bersihkan(el, rec) {
  if (aktif.get(el) === rec) aktif.delete(el)
  if (el.style.transformOrigin === rec.origin) el.style.transformOrigin = ''
}

function denyut(el, axis, { ms, dir = 1, tepi = false }) {
  if (!el) return null
  const lama = aktif.get(el)
  if (typeof el.animate !== 'function' || reduced()) {
    if (lama) { lama.anim.cancel(); bersihkan(el, lama) }
    return null
  }
  const duration = gerakMs(ms)
  if (!(duration > 0)) {
    if (lama) { lama.anim.cancel(); bersihkan(el, lama) }
    return null
  }
  const frames = polaPil(axis, { tepi })
  if (lama) {
    const cur = skalaSekarang(el)
    lama.anim.cancel()
    if (cur) frames[0] = { ...frames[0], scale: `${cur[0]} ${cur[1]}` }
  }
  const origin = originPil(axis, { tepi, dir })
  el.style.transformOrigin = origin
  const anim = el.animate(frames, { duration, easing: 'linear' })
  const rec = { anim, origin }
  aktif.set(el, rec)
  const lepas = () => bersihkan(el, rec)
  anim.onfinish = lepas
  anim.oncancel = lepas
  return anim
}

export function jelly(el, axis = 'x', { ms = JELLY_MS, dir = 1, tepi = false } = {}) {
  return denyut(el, axis, { ms, dir, tepi })
}

export function jellyGeser(el, { ms = GESER_MS, dir = 1, tepi = false } = {}) {
  return denyut(el, 'x', { ms, dir, tepi })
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
