/* Katalog font aplikasi (murni, tanpa DOM — bisa diuji di Node).

   Memilih font = memasang `data-font="<key>"` di <html> (lib/theme.js) dan
   index.css menimpa `--font-sans` untuk kunci itu. `stack` di bawah HARUS sama
   persis dengan nilai `--font-sans` di index.css; tests/test-font.mjs
   memeriksanya, begitu juga daftar family di @import Google Fonts.

   Hanya font berlisensi terbuka (OFL) yang dibundel. Font Samsung/MiSans sengaja
   tidak ada: lisensi pemakaian pihak ketiganya belum jelas. Pilihan "Sistem"
   memakai font bawaan HP, jadi di Samsung hasilnya One UI Sans dan di Xiaomi
   HyperOS MiSans — tanpa mengunduh atau menyalin berkas font apa pun. */

export const FONT_KEY = 'avara:font'
export const DEFAULT_FONT = 'jakarta'

const FALLBACK = 'system-ui, sans-serif'

/* `family`: nama di Google Fonts (null = tidak ada yang diunduh).
   `script: true` = font tulis tangan; dikelompokkan terpisah di lembar pilihan
   dan memakai `cursive` sebagai cadangan. Sebagian font skrip hanya punya satu
   bobot, jadi penggeser Ketebalan tidak mengubahnya. */
export const FONTS = [
  { key: 'jakarta', label: 'Plus Jakarta Sans', family: 'Plus Jakarta Sans', stack: `"Plus Jakarta Sans", ${FALLBACK}` },
  { key: 'inter', label: 'Inter', family: 'Inter', stack: `"Inter", ${FALLBACK}` },
  { key: 'figtree', label: 'Figtree', family: 'Figtree', stack: `"Figtree", ${FALLBACK}` },
  { key: 'lexend', label: 'Lexend', family: 'Lexend', stack: `"Lexend", ${FALLBACK}` },
  { key: 'dmsans', label: 'DM Sans', family: 'DM Sans', stack: `"DM Sans", ${FALLBACK}` },
  { key: 'manrope', label: 'Manrope', family: 'Manrope', stack: `"Manrope", ${FALLBACK}` },
  { key: 'nunito', label: 'Nunito', family: 'Nunito', stack: `"Nunito", ${FALLBACK}` },
  { key: 'poppins', label: 'Poppins', family: 'Poppins', stack: `"Poppins", ${FALLBACK}` },
  { key: 'outfit', label: 'Outfit', family: 'Outfit', stack: `"Outfit", ${FALLBACK}` },
  { key: 'sora', label: 'Sora', family: 'Sora', stack: `"Sora", ${FALLBACK}` },
  { key: 'rubik', label: 'Rubik', family: 'Rubik', stack: `"Rubik", ${FALLBACK}` },
  { key: 'worksans', label: 'Work Sans', family: 'Work Sans', stack: `"Work Sans", ${FALLBACK}` },
  { key: 'spacegrotesk', label: 'Space Grotesk', family: 'Space Grotesk', stack: `"Space Grotesk", ${FALLBACK}` },
  { key: 'urbanist', label: 'Urbanist', family: 'Urbanist', stack: `"Urbanist", ${FALLBACK}` },
  { key: 'karla', label: 'Karla', family: 'Karla', stack: `"Karla", ${FALLBACK}` },
  { key: 'onest', label: 'Onest', family: 'Onest', stack: `"Onest", ${FALLBACK}` },
  { key: 'sistem', label: 'Sistem', family: null, stack: FALLBACK },
  { key: 'pacifico', label: 'Pacifico', family: 'Pacifico', stack: '"Pacifico", cursive', script: true },
  { key: 'dancing', label: 'Dancing Script', family: 'Dancing Script', stack: '"Dancing Script", cursive', script: true },
  { key: 'caveat', label: 'Caveat', family: 'Caveat', stack: '"Caveat", cursive', script: true },
]

/* Nilai tersimpan yang tak dikenal (mis. font yang kelak dihapus dari daftar)
   jatuh ke bawaan, supaya tidak ada keadaan "tidak ada yang terpilih". */
export const normalizeFont = (key) => (FONTS.some((f) => f.key === key) ? key : DEFAULT_FONT)

export const fontOf = (key) => FONTS.find((f) => f.key === normalizeFont(key))
