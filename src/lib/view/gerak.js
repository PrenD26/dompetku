/* Tingkat animasi pilihan pengguna (Preferensi → Tampilan → Animasi).

   Tiga posisi. Suara sistem TIDAK terikat ke pilihan ini (ia punya sakelar sendiri di
   Preferensi → Suara sistem), jadi bunyi tetap ada di ketiganya.

   - `mati`: semua transisi/animasi CSS dimatikan; Motion berhenti memindahkan
     transform/layout; angka dan grafik langsung ke nilai akhir. Suara tetap.
     Latar di belakang lembar/dialog/menu tahan Catat berupa layar semi gelap tanpa blur.
   - `halus`: animasi dan gerak yang sama dengan Penuh, tetapi durasinya dipangkas
     (lihat `GERAK_T`). Suara tetap. Tanpa blur: latar berupa layar semi gelap seperti
     versi lama.
   - `penuh`: semua animasi, suara, dan efek blur di belakang lembar/dialog.

   Pilihan disimpan per perangkat di localStorage. `prefers-reduced-motion` dari
   OS tetap dihormati sebagai batas ATAS: bila OS meminta gerak dikurangi, level
   efektif maksimal `halus`, apa pun pilihan pengguna.

   Murni kecuali `applyGerak`/`initGerak` (menyentuh DOM), jadi bisa diuji di Node. */

export const GERAK_KEY = 'avara:gerak'

export const GERAK = [
  { key: 'mati', label: 'Mati', desc: 'Tanpa animasi, suara tetap ada. Paling ringan untuk HP lama.' },
  { key: 'halus', label: 'Halus', desc: 'Animasi dipercepat, suara tetap ada, tanpa blur.' },
  { key: 'penuh', label: 'Penuh', desc: 'Animasi penuh dengan suara dan efek blur.' },
]

/* Pengali durasi tiap level. 0 = tanpa animasi; 0,5 = setengah durasi penuh. Dipakai CSS
   (`--gerak-t`, lewat scripts/postcss-gerak-scale.mjs) dan kode Motion/JS (`gerakT`, `gerakMs`). */
export const GERAK_T = { mati: 0, halus: 0.5, penuh: 1 }

export const DEFAULT_GERAK = 'penuh'

/* Pilihan lama `sedang` (versi sebelum 3.7.7) dipindah ke `halus`: sama-sama lebih ringan dari Penuh. */
const LEGACY = { sedang: 'halus' }

const KEYS = GERAK.map((g) => g.key)
const RANK = Object.fromEntries(GERAK.map((g, i) => [g.key, i]))

/* Nilai tak dikenal (kosong, dari versi lama, atau di luar daftar) jatuh ke
   bawaan, supaya tidak ada keadaan "tidak ada yang terpilih". */
export const normalizeGerak = (v) => (KEYS.includes(v) ? v : (LEGACY[v] ?? DEFAULT_GERAK))

export const gerakLabel = (v) => GERAK[RANK[normalizeGerak(v)]].label

export const gerakDesc = (v) => GERAK[RANK[normalizeGerak(v)]].desc

const read = () => { try { return localStorage.getItem(GERAK_KEY) } catch { return null } }
const write = (v) => { try { localStorage.setItem(GERAK_KEY, v) } catch { /* mode privat */ } }

export const getGerak = () => normalizeGerak(read())

let rmq
const osReduce = () => {
  try {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    rmq ??= window.matchMedia('(prefers-reduced-motion: reduce)')
    return rmq.matches
  } catch { return false }
}

/* Level yang benar-benar dipakai. OS reduce hanya bisa menurunkan, tidak
   menaikkan: `mati` tetap `mati`, `penuh` menjadi `halus`. */
export function effectiveGerak(level = getGerak(), os = osReduce()) {
  const k = normalizeGerak(level)
  return os && RANK[k] > RANK.halus ? 'halus' : k
}

/* Dipakai animasi yang harus benar-benar diam: transform, layout, angka, grafik.
   Hanya `mati`; `halus` tetap bergerak, hanya lebih cepat. */
export const reduced = () => effectiveGerak() === 'mati'

/* Pengali durasi level efektif: 0 (mati), 0,5 (halus), 1 (penuh). */
export const gerakT = (level = effectiveGerak()) => GERAK_T[normalizeGerak(level)]

/* Durasi (ms) setelah dikalikan `gerakT`. Dipakai jeda JS yang menunggu animasi CSS/Motion selesai. */
export const gerakMs = (ms, level) => Math.round(ms * gerakT(level))

/* Efek blur di belakang lembar, dialog, dan menu tahan Catat: hanya Penuh. */
export const gerakBlur = (level = effectiveGerak()) => normalizeGerak(level) === 'penuh'

/* Hanya Penuh. Tidak lagi dipakai untuk menahan animasi; dipertahankan untuk pemeriksaan level. */
export const gerakPenuh = () => effectiveGerak() === 'penuh'

const listeners = new Set()
const emit = () => { for (const fn of listeners) fn() }

export function subscribeGerak(fn) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

/* Pasang ke <html>. Dipanggil saat aplikasi dibuka dan setiap pilihan berubah. */
export function applyGerak(root = document.documentElement) {
  if (!root) return
  const lv = effectiveGerak()
  root.dataset.gerak = lv
  root.style.setProperty('--gerak-t', String(gerakT(lv)))
}

export function setGerak(v) {
  const k = normalizeGerak(v)
  write(k)
  applyGerak()
  emit()
}

let inited = false
/* Dengar perubahan `prefers-reduced-motion` dari OS. Sekali per peluncuran. */
export function initGerak() {
  applyGerak()
  if (inited) return
  inited = true
  try {
    window.matchMedia?.('(prefers-reduced-motion: reduce)')
      ?.addEventListener?.('change', () => { applyGerak(); emit() })
  } catch { /* peramban lama tanpa addEventListener */ }
}
