/* Tingkat animasi pilihan pengguna (Preferensi → Tampilan → Animasi).

   Empat posisi, dari yang paling ringan untuk HP lama sampai perilaku penuh:

   - `mati`: semua transisi/animasi CSS dimatikan; Motion berhenti memindahkan
     transform/layout; angka dan grafik langsung ke nilai akhir.
   - `halus`: hanya pudar opacity singkat. Geser/spring/zoom dimatikan.
   - `sedang`: semua animasi interaksi (sheet, daftar, angka, ganti tema) tetap,
     hiasan sekali jalan (gambar grafik, reveal saat gulir, intro boot) dimatikan.
   - `penuh`: perilaku lama, semua animasi.

   Pilihan disimpan per perangkat di localStorage. `prefers-reduced-motion` dari
   OS tetap dihormati sebagai batas ATAS: bila OS meminta gerak dikurangi, level
   efektif maksimal `halus`, apa pun pilihan pengguna.

   Murni kecuali `applyGerak`/`initGerak` (menyentuh DOM), jadi bisa diuji di Node. */

export const GERAK_KEY = 'avara:gerak'

export const GERAK = [
  { key: 'mati', label: 'Mati', desc: 'Tanpa animasi. Paling ringan untuk HP lama.' },
  { key: 'halus', label: 'Halus', desc: 'Hanya pudar singkat, tanpa geser atau zoom.' },
  { key: 'sedang', label: 'Sedang', desc: 'Animasi interaksi tetap; hiasan sekali jalan diam.' },
  { key: 'penuh', label: 'Penuh', desc: 'Semua animasi, termasuk grafik dan intro.' },
]

export const DEFAULT_GERAK = 'penuh'

const KEYS = GERAK.map((g) => g.key)
const RANK = Object.fromEntries(GERAK.map((g, i) => [g.key, i]))

/* Nilai tak dikenal (kosong, dari versi lama, atau di luar daftar) jatuh ke
   bawaan, supaya tidak ada keadaan "tidak ada yang terpilih". */
export const normalizeGerak = (v) => (KEYS.includes(v) ? v : DEFAULT_GERAK)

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

/* Dipakai animasi yang harus benar-benar diam: transform, layout, angka, grafik. */
export const reduced = () => RANK[effectiveGerak()] <= RANK.halus

/* Hiasan sekali jalan (gambar grafik, reveal, spark login, intro boot). */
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
  root.dataset.gerak = effectiveGerak()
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
