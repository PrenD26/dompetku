/* Bentuk squircle One UI.

   Latar ikon One UI bukan persegi `border-radius` biasa: sisinya hampir lurus
   lalu melengkung makin rapat ke sudut (kurva kontinu). Kita hampiri dengan
   superelips |x|^n + |y|^n = 1. n = 5 paling dekat dengan contoh di panduan
   Iconography > Background (n = 2 lingkaran, n -> tak hingga persegi).

   Jalurnya dibuat sebagai Bezier kubik (Catmull-Rom tertutup) supaya mulus di
   semua ukuran dengan titik yang sedikit. Dipakai di dua tempat yang HARUS
   sama persis: `clip-path` (IconTile.jsx) dan garis tepi di index.css
   (`.oui-tile::after`); tests/test-oneui.mjs memeriksa keduanya. */

export const SQUIRCLE_N = 3.5

const fmt = (v, digits) => String(Number(v.toFixed(digits)))

/* size   = sisi kanvas (1 untuk clipPath objectBoundingBox, 100 untuk garis tepi)
   inset  = jarak jalur dari tepi kanvas (agar goresan tidak terpotong)
   digits = jumlah desimal */
export function squirclePath(size = 1, inset = 0, digits = 3, n = SQUIRCLE_N, steps = 14) {
  const r = size / 2 - inset
  const c = size / 2
  const e = 2 / n

  /* Satu kuadran (kanan -> bawah) disampel dengan jarak BUSUR yang sama, lalu
     diputar 90 derajat tiga kali. Sampel sudut yang rata membuat titik
     menggerombol di dekat sumbu dan Bezier-nya bergelombang di sana. */
  const dense = []
  for (let k = 0; k <= 2000; k++) {
    const t = (Math.PI / 2) * (k / 2000)
    dense.push([Math.cos(t) ** e, Math.sin(t) ** e])
  }
  const cum = [0]
  for (let k = 1; k < dense.length; k++) {
    cum.push(cum[k - 1] + Math.hypot(dense[k][0] - dense[k - 1][0], dense[k][1] - dense[k - 1][1]))
  }
  const quad = []
  for (let j = 0; j < steps; j++) {
    const want = (cum[cum.length - 1] * j) / steps
    let k = 1
    while (k < cum.length - 1 && cum[k] < want) k++
    const f = (want - cum[k - 1]) / (cum[k] - cum[k - 1] || 1)
    quad.push([
      dense[k - 1][0] + (dense[k][0] - dense[k - 1][0]) * f,
      dense[k - 1][1] + (dense[k][1] - dense[k - 1][1]) * f,
    ])
  }
  const pts = []
  for (let q = 0; q < 4; q++) {
    for (const [x, y] of quad) {
      const [rx, ry] = q === 0 ? [x, y] : q === 1 ? [-y, x] : q === 2 ? [-x, -y] : [y, -x]
      pts.push([c + r * rx, c + r * ry])
    }
  }
  const total = pts.length
  const at = (i) => pts[(i + total) % total]
  let d = `M${fmt(pts[0][0], digits)} ${fmt(pts[0][1], digits)}`
  for (let i = 0; i < total; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2)
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += `C${fmt(c1[0], digits)} ${fmt(c1[1], digits)} ${fmt(c2[0], digits)} ${fmt(c2[1], digits)} ${fmt(p2[0], digits)} ${fmt(p2[1], digits)}`
  }
  return d + 'Z'
}

/* Nilai yang dipasang di CSS. Jangan diubah sebelah-sebelah: ubah di sini,
   jalankan `node tests/test-oneui.mjs` untuk melihat nilai CSS yang baru. */
export const SQUIRCLE_CLIP = squirclePath(1, 0, 3)
export const SQUIRCLE_RING = { size: 100, inset: 1.3, digits: 2 }
export const squircleRing = () => squirclePath(SQUIRCLE_RING.size, SQUIRCLE_RING.inset, SQUIRCLE_RING.digits)

/* Data-URI SVG untuk garis tepi tipis (outline) dan garis putus-putus. */
const enc = (svg) => svg.replace(/</g, '%3C').replace(/>/g, '%3E').replace(/#/g, '%23')
export const ringUri = (stroke, extra = '') => enc(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'>`
  + `<path d='${squircleRing()}' fill='none' stroke='${stroke}' stroke-width='2.4'${extra}/></svg>`
)
