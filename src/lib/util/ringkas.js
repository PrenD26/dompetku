/* Nominal ringkas untuk widget Ringkasan: 3.240.000 -> "3,24 jt", 750.000 -> "750 rb".

   Satuan: M (miliar), jt, rb, dan tanpa satuan di bawah seribu. Desimal makin
   sedikit makin besar angkanya (dua digit di bawah 10, satu di bawah 100, nol
   sesudahnya). Hasil pembulatan yang menyentuh 1.000 naik ke satuan berikutnya
   (999.960 jadi "1 jt", bukan "1.000 rb"). Murni angka, tanpa penyamaran: yang
   menyamarkan adalah `maskedRingkas` di format.js. */

const UNITS = [[1e9, 'M'], [1e6, 'jt'], [1e3, 'rb']]

const digitsFor = (x, unit) => (!unit ? 0 : x < 10 ? 2 : x < 100 ? 1 : 0)

const fmt = (x, d) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: d }).format(x)

function scale(abs) {
  const hit = UNITS.find(([base]) => abs >= base)
  return hit ? { x: abs / hit[0], unit: hit[1], base: hit[0] } : { x: abs, unit: '', base: 1 }
}

/* -> { text, unit, negative }. `text` sudah tanpa tanda minus; pakai `negative`. */
export function ringkas(n) {
  const v = Number(n) || 0
  const negative = v < 0
  let s = scale(Math.abs(v))
  let d = digitsFor(s.x, s.unit)
  let r = Number(s.x.toFixed(d))
  if (r >= 1000 && s.base < 1e9) {
    s = scale(r * s.base)
    d = digitsFor(s.x, s.unit)
    r = Number(s.x.toFixed(d))
  }
  return { text: fmt(r, d), unit: s.unit, negative: negative && r !== 0 }
}

/* "Rp 1,6 jt", "-Rp 200 rb" ditulis "Rp -200 rb" supaya tanda tidak terpisah dari angka. */
export function ringkasRupiah(n) {
  const { text, unit, negative } = ringkas(n)
  return 'Rp\u00A0' + (negative ? '-' : '') + text + (unit ? '\u00A0' + unit : '')
}
