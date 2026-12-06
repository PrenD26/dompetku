/* Ukuran dan ketebalan huruf pilihan pengguna (Preferensi → Font).

   Dua angka kecil di localStorage, dipasang sebagai variabel CSS di <html>:
   - `--fs`: pengali ukuran huruf (1 = bawaan). Semua `font-size` di CSS dibungkus
     `calc(<ukuran> * var(--fs, 1))` saat build oleh scripts/postcss-font-scale.mjs,
     jadi satu variabel ini menskalakan SELURUH teks tanpa menyentuh jarak/tata letak.
   - `--fw`: geseran ketebalan (−100…+100) yang ditambahkan ke tiap bobot Tailwind
     (`font-medium`, `font-bold`, dst.; lihat `@theme` di index.css).

   Murni kecuali `applyTypo` (menyentuh DOM), jadi bisa diuji di Node. Nilai bawaan
   TIDAK menulis variabel apa pun ke <html>, sama seperti pilihan font bawaan. */

export const FS_KEY = 'avara:fs'
export const FW_KEY = 'avara:fw'

/* Ukuran dalam persen. Batas atas 125 supaya baris yang sengaja dipotong (`truncate`)
   dan kartu bertinggi tetap terbaca; batas bawah 85 supaya teks kecil tidak lenyap.
   Langkah 1% (bukan 5%) supaya thumb dan teks bergerak mulus, bukan melompat. */
export const FS_MIN = 85
export const FS_MAX = 125
export const FS_STEP = 1
export const FS_DEFAULT = 100

/* Ketebalan: geseran bobot. Font variabel (lihat @import di index.css) merender
   nilai antara, jadi langkah 5 cukup halus; hasil akhirnya tetap dijepit ke
   400–800 di CSS. Poppins masih statis, jadi di font itu nilainya membulat. */
export const FW_MIN = -100
export const FW_MAX = 100
export const FW_STEP = 5
export const FW_DEFAULT = 0

/* Lima nama untuk posisi yang mudah dikenali; nilai di antaranya memakai nama
   terdekat. */
const FW_STOPS = [-100, -50, 0, 50, 100]
const FW_LABELS = { '-100': 'Tipis', '-50': 'Agak tipis', 0: 'Normal', 50: 'Agak tebal', 100: 'Tebal' }

/* Nilai tak dikenal (kosong, bukan angka, di luar batas) jatuh ke bawaan atau dijepit
   ke ujung terdekat, lalu dibulatkan ke kelipatan langkah. */
function snap(value, { min, max, step, def }) {
  if (value === null || value === undefined || value === '') return def
  const n = Number(value)
  if (!Number.isFinite(n)) return def
  const clamped = Math.min(max, Math.max(min, n))
  const snapped = Math.round(clamped / step) * step
  return Math.min(max, Math.max(min, snapped))
}

export const normalizeFontSize = (v) => snap(v, { min: FS_MIN, max: FS_MAX, step: FS_STEP, def: FS_DEFAULT })
export const normalizeFontWeight = (v) => snap(v, { min: FW_MIN, max: FW_MAX, step: FW_STEP, def: FW_DEFAULT })

export const fontSizeLabel = (v) => `${normalizeFontSize(v)}%`
export const fontWeightLabel = (v) => {
  const n = normalizeFontWeight(v)
  const near = FW_STOPS.reduce((best, x) => (Math.abs(x - n) < Math.abs(best - n) ? x : best), FW_STOPS[0])
  return FW_LABELS[near]
}

const read = (key) => { try { return localStorage.getItem(key) } catch { return null } }
const write = (key, value) => { try { localStorage.setItem(key, String(value)) } catch { /* mode privat */ } }

export const getFontSize = () => normalizeFontSize(read(FS_KEY))
export const getFontWeight = () => normalizeFontWeight(read(FW_KEY))

/* Pasang ke <html>. Dipanggil dari `applyTheme` (lib/view/theme.js), jadi ikut jalan
   saat aplikasi dibuka dan setiap pengaturan tampilan berubah. */
export function applyTypo(root = document.documentElement) {
  const size = getFontSize()
  const weight = getFontWeight()
  if (size === FS_DEFAULT) root.style.removeProperty('--fs')
  else root.style.setProperty('--fs', String(size / 100))
  if (weight === FW_DEFAULT) root.style.removeProperty('--fw')
  else root.style.setProperty('--fw', String(weight))
}

export function setFontSize(v) { write(FS_KEY, normalizeFontSize(v)); applyTypo() }
export function setFontWeight(v) { write(FW_KEY, normalizeFontWeight(v)); applyTypo() }
