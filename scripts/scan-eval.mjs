/* Uji fungsi inti scan tanpa browser & tanpa foto asli.
   Membuat "foto" sintetis: kertas putih miring di atas meja gelap, dengan
   baris teks, blur, dan cahaya tidak rata — sudut aslinya diketahui, sehingga
   deteksi bisa diukur objektif (IoU).

   Jalankan: node scripts/scan-eval.mjs            (ringkas)
             node scripts/scan-eval.mjs --verbose  (per kasus) */

import { detectDocument, enhanceImage, sharpness, toGray } from '../src/lib/scan/scan.js'

const VERBOSE = process.argv.includes('--verbose')

/* PRNG deterministik supaya hasil bisa dibandingkan antar-perubahan. */
let seed = 12345
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)

function blank(w, h, rgb) {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = rgb[0]
    data[i + 1] = rgb[1]
    data[i + 2] = rgb[2]
    data[i + 3] = 255
  }
  return { data, width: w, height: h }
}

function blur(img, radius) {
  const { data, width: w, height: h } = img
  const out = new Uint8ClampedArray(data.length)
  const win = radius * 2 + 1
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0
      let g = 0
      let b = 0
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const i = (clamp(y + dy, 0, h - 1) * w + clamp(x + dx, 0, w - 1)) * 4
          r += data[i]
          g += data[i + 1]
          b += data[i + 2]
        }
      }
      const o = (y * w + x) * 4
      out[o] = r / win / win
      out[o + 1] = g / win / win
      out[o + 2] = b / win / win
      out[o + 3] = 255
    }
  }
  return { data: out, width: w, height: h }
}

/* Kertas persegi panjang yang diputar di tengah frame. */
function scene({ angle = 0, paperW = 0.58, paperH = 0.82, blurRadius = 0, light = 0, dark = 38 }) {
  const w = 600
  const h = 900
  const img = blank(w, h, [dark, dark - 3, dark - 6])

  /* meja: gradien cahaya + butir */
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const n = (rnd() - 0.5) * 14
      const glow = 20 * (1 - Math.hypot(x - w * 0.5, y - h * 0.35) / Math.hypot(w, h))
      img.data[i] = clamp(dark + n + glow, 0, 255)
      img.data[i + 1] = clamp(dark - 3 + n + glow, 0, 255)
      img.data[i + 2] = clamp(dark - 6 + n + glow, 0, 255)
    }
  }

  const a = (angle * Math.PI) / 180
  const pw = w * paperW
  const ph = h * paperH
  const cx = w / 2
  const cy = h / 2
  const ca = Math.cos(a)
  const sa = Math.sin(a)
  const paper = []
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x - cx
      const dy = y - cy
      const u = dx * ca + dy * sa
      const v = -dx * sa + dy * ca
      if (Math.abs(u) <= pw / 2 && Math.abs(v) <= ph / 2) paper.push([x, y, u, v])
    }
  }

  /* kertas: luma ±180 (bukan 255 — meniru foto yang kurang cahaya) */
  const paperLuma = 150 + light
  for (const [x, y, u, v] of paper) {
    const i = (y * w + x) * 4
    const edge = Math.min(pw / 2 - Math.abs(u), ph / 2 - Math.abs(v))
    const shade = edge < 3 ? 0.82 : 1
    const n = (rnd() - 0.5) * 10
    const val = clamp(paperLuma * shade + n, 0, 255)
    img.data[i] = val
    img.data[i + 1] = val
    img.data[i + 2] = clamp(val - 2, 0, 255)
  }

  /* teks: bar gelap, tinggi ±9 px, jarak 22 px */
  const textH = 9
  const gap = 22
  for (let v = -ph / 2 + 40; v < ph / 2 - 30; v += gap) {
    const long = rnd() > 0.25
    const spanU = long ? pw * 0.4 : pw * 0.26
    const offU = (rnd() - 0.5) * (pw * 0.5 - spanU)
    for (const [x, y, u, vv] of paper) {
      if (Math.abs(vv - v) > textH / 2) continue
      if (Math.abs(u - offU) > spanU / 2) continue
      const i = (y * w + x) * 4
      const val = 45 + (rnd() - 0.5) * 16
      img.data[i] = val
      img.data[i + 1] = val
      img.data[i + 2] = val
    }
  }

  const out = blurRadius > 0 ? blur(img, blurRadius) : img
  const gt = [
    [cx - (pw / 2) * ca + (ph / 2) * sa, cy - (pw / 2) * sa - (ph / 2) * ca],
    [cx + (pw / 2) * ca + (ph / 2) * sa, cy + (pw / 2) * sa - (ph / 2) * ca],
    [cx + (pw / 2) * ca - (ph / 2) * sa, cy + (pw / 2) * sa + (ph / 2) * ca],
    [cx - (pw / 2) * ca - (ph / 2) * sa, cy - (pw / 2) * sa + (ph / 2) * ca],
  ].map(([x, y]) => [clamp(x / w, 0, 1), clamp(y / h, 0, 1)])
  return { img: out, gt }
}

/* IoU + recall dengan rasterisasi 200×300.
   Recall (bagian kertas yang ikut terpotong) lebih penting daripada IoU:
   kelebihan latar tidak apa-apa, teks yang terpotong tidak bisa dipulihkan. */
function overlap(quad, gt, w = 200, h = 300) {
  const inside = (poly, x, y) => {
    let hit = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i]
      const [xj, yj] = poly[j]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
    }
    return hit
  }
  let both = 0
  let uni = 0
  let gtCount = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = (x + 0.5) / w
      const py = (y + 0.5) / h
      const a = inside(quad, px, py)
      const b = inside(gt, px, py)
      if (b) gtCount++
      if (a && b) both++
      if (a || b) uni++
    }
  }
  return { iou: uni ? both / uni : 0, recall: gtCount ? both / gtCount : 0 }
}

/* ---------------- Kasus ---------------- */

const cases = [
  ['tegak, tajam', { angle: 0 }],
  ['miring 4°', { angle: 4 }],
  ['miring 9°', { angle: 9 }],
  ['miring 15°', { angle: 15 }],
  ['miring 22°', { angle: 22 }],
  ['blur ringan', { angle: 6, blurRadius: 1 }],
  ['blur sedang', { angle: 6, blurRadius: 2 }],
  ['gelap', { angle: 6, light: -50 }],
  ['kertas kecil', { paperW: 0.34, paperH: 0.5 }],
]

let pass = 0
console.log('== deteksi ==')
for (const [name, opt] of cases) {
  const { img, gt } = scene(opt)
  const found = detectDocument(img)
  const { iou, recall } = found ? overlap(found.quad, gt) : { iou: 0, recall: 0 }
  const ok = recall >= 0.97 && iou >= 0.8
  if (ok) pass++
  console.log(`${ok ? 'ok  ' : 'GAGAL'}  ${name.padEnd(16)} recall=${recall.toFixed(3)}  IoU=${iou.toFixed(3)}  area=${found ? found.area.toFixed(2) : '-'}  sudut=${found ? ((found.angle * 180) / Math.PI).toFixed(1) + '°' : '-'}`)
  if (VERBOSE && found) console.log('       quad=' + JSON.stringify(found.quad.map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)])))
}

console.log('\n== ketajaman (semakin blur, semakin kecil) ==')
for (const r of [0, 1, 2, 3]) {
  const { img } = scene({ angle: 6, blurRadius: r })
  console.log(`blur=${r}  sharp=${sharpness(img).toFixed(3)}`)
}

console.log('\n== perbaikan cahaya ==')
{
  const { img, gt } = scene({ angle: 6, light: -50 })
  const inside = (poly, x, y) => {
    let hit = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i]
      const [xj, yj] = poly[j]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
    }
    return hit
  }
  const levels = (image) => {
    const g = toGray(image)
    const vals = []
    for (let y = 0; y < image.height; y++) {
      for (let x = 0; x < image.width; x++) {
        if (inside(gt, x / image.width, y / image.height)) vals.push(g[y * image.width + x])
      }
    }
    vals.sort((a, b) => a - b)
    const at = (p) => Math.round(vals[Math.round(p * (vals.length - 1))])
    return { p10: at(0.1), p50: at(0.5), p90: at(0.9) }
  }
  const before = levels(img)
  const after = levels(enhanceImage(img))
  console.log(`di dalam kertas — sebelum  teks(p10)=${before.p10}  kertas(p50)=${before.p50}  terang(p90)=${before.p90}`)
  console.log(`di dalam kertas — sesudah  teks(p10)=${after.p10}  kertas(p50)=${after.p50}  terang(p90)=${after.p90}`)
  console.log(`selisih kertas−teks: ${before.p50 - before.p10} → ${after.p50 - after.p10}`)
}

console.log(`\n${pass}/${cases.length} kasus deteksi lolos (recall >= 0.97, IoU >= 0.80)`)
