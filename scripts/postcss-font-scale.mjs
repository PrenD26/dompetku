/* Plugin PostCSS: membungkus tiap `font-size` bersatuan tetap dengan `* var(--fs, 1)`.

   Kenapa di build, bukan di kode: ukuran teks aplikasi tersebar di ratusan kelas
   (`text-[15px]`, `text-sm`, …). Mengubah `html { font-size }` hanya menggeser yang
   bersatuan rem DAN ikut menggeser semua jarak. Dengan membungkus deklarasi hasil
   Tailwind, satu variabel `--fs` (lib/view/typo.js) menskalakan semua teks saja.

   Hanya nilai sederhana yang dibungkus: `15px`, `0.875rem`, `var(--text-sm)`.
   `inherit`, persen, `em`, `max(16px, 1em)` (pencegah zoom iOS di kolom isian) dan
   nilai yang sudah memakai `--fs` dibiarkan. */
const SCALABLE = /^(?:\d*\.?\d+(?:px|rem)|var\(--text-[\w-]+\))$/

/** Nilai baru bila `value` perlu diskalakan; `null` bila dibiarkan. */
export function scaleFontSize(value) {
  const v = String(value).trim()
  return SCALABLE.test(v) ? `calc(${v} * var(--fs, 1))` : null
}

export default function fontScale() {
  return {
    postcssPlugin: 'avara-font-scale',
    Declaration: {
      'font-size': (decl) => {
        const out = scaleFontSize(decl.value)
        if (out) decl.value = out
      },
    },
  }
}
fontScale.postcss = true
