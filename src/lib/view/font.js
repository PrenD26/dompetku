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

/* `family`: nama di Google Fonts (null = tidak ada yang diunduh). */
export const FONTS = [
  { key: 'jakarta', label: 'Plus Jakarta Sans', desc: 'Bawaan Avara', family: 'Plus Jakarta Sans', stack: `"Plus Jakarta Sans", ${FALLBACK}` },
  { key: 'inter', label: 'Inter', desc: 'Netral dan tajam, nyaman untuk angka', family: 'Inter', stack: `"Inter", ${FALLBACK}` },
  { key: 'figtree', label: 'Figtree', desc: 'Bulat dan ramah', family: 'Figtree', stack: `"Figtree", ${FALLBACK}` },
  { key: 'lexend', label: 'Lexend', desc: 'Lebar, dirancang agar mudah dibaca', family: 'Lexend', stack: `"Lexend", ${FALLBACK}` },
  { key: 'sistem', label: 'Sistem', desc: 'Mengikuti font bawaan HP', family: null, stack: FALLBACK },
]

/* Nilai tersimpan yang tak dikenal (mis. font yang kelak dihapus dari daftar)
   jatuh ke bawaan, supaya tidak ada keadaan "tidak ada yang terpilih". */
export const normalizeFont = (key) => (FONTS.some((f) => f.key === key) ? key : DEFAULT_FONT)

export const fontOf = (key) => FONTS.find((f) => f.key === normalizeFont(key))
