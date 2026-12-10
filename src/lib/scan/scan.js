/* Deteksi dokumen, crop, dan perbaikan gambar struk.
   Semuanya berjalan di perangkat. Sesudahnya gambar dibaca OCR lokal (Avara AI mati) atau, bila Avara AI
   menyala, diekspor lewat `toJpegDataUrl` dan dikirim ke Avara AI untuk dibaca sepenuhnya.

   Fungsi inti (toGray/detectDocument/enhanceImage/sharpness) bekerja pada
   objek mirip ImageData { data, width, height } dan tidak menyentuh DOM,
   supaya bisa diuji tanpa browser. Bagian bawah file adalah perekat canvas. */

/* Ambang "kurang tajam". Diukur dari rasio mean|Laplacian| / simpangan baku:
   screenshot tajam ≈ 1,9–2,7; foto struk HP yang masih terbaca ≈ 0,12–0,40;
   foto benar-benar blur ≈ 0,05–0,11. Ambang ini hanya menolak yang parah. */
export const SHARP_WARN = 0.12

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)

/* ---------- Piksel ---------- */

export function toGray(img) {
  const { data, width, height } = img
  const g = new Float32Array(width * height)
  for (let i = 0, p = 0; i < g.length; i++, p += 4) {
    g[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]
  }
  return g
}

/* Persentil dari histogram 256 bin (nilai 0..255). */
export function percentile(sortedHist, total, p) {
  const want = total * p
  let acc = 0
  for (let i = 0; i < 256; i++) {
    acc += sortedHist[i]
    if (acc >= want) return i
  }
  return 255
}

function histogram(values) {
  const hist = new Float64Array(256)
  for (let i = 0; i < values.length; i++) hist[clamp(Math.round(values[i]), 0, 255)]++
  return hist
}

function otsu(hist) {
  let sum = 0
  let count = 0
  for (let i = 0; i < 256; i++) {
    sum += i * hist[i]
    count += hist[i]
  }
  if (!count) return 128
  let sumB = 0
  let wB = 0
  let best = 0
  let bestVar = -1
  for (let i = 0; i < 256; i++) {
    wB += hist[i]
    if (!wB) continue
    const wF = count - wB
    if (!wF) break
    sumB += i * hist[i]
    const mB = sumB / wB
    const mF = (sum - sumB) / wF
    const between = wB * wF * (mB - mF) * (mB - mF)
    if (between > bestVar) {
      bestVar = between
      best = i
    }
  }
  return best
}

/* Box blur separable, O(n) per arah. radius dalam piksel. */
function boxBlur(src, w, h, radius) {
  const r = Math.max(1, Math.round(radius))
  const tmp = new Float32Array(w * h)
  const out = new Float32Array(w * h)
  const win = r * 2 + 1
  for (let y = 0; y < h; y++) {
    const row = y * w
    let acc = 0
    for (let x = -r; x <= r; x++) acc += src[row + clamp(x, 0, w - 1)]
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc / win
      acc -= src[row + clamp(x - r, 0, w - 1)]
      acc += src[row + clamp(x + r + 1, 0, w - 1)]
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0
    for (let y = -r; y <= r; y++) acc += tmp[clamp(y, 0, h - 1) * w + x]
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / win
      acc -= tmp[clamp(y - r, 0, h - 1) * w + x]
      acc += tmp[clamp(y + r + 1, 0, h - 1) * w + x]
    }
  }
  return out
}

/* ---------- Ketajaman ---------- */

/* mean|Laplacian| dibagi simpangan baku cahaya. Bebas dari tingkat kontras,
   jadi bisa dipakai untuk menolak foto blur sebelum OCR. */
export function sharpness(img) {
  const g = toGray(img)
  const { width: w, height: h } = img
  if (w < 8 || h < 8) return 1
  let mean = 0
  for (let i = 0; i < g.length; i++) mean += g[i]
  mean /= g.length
  let sd = 0
  for (let i = 0; i < g.length; i++) {
    const d = g[i] - mean
    sd += d * d
  }
  sd = Math.sqrt(sd / g.length)
  if (sd < 1) return 0
  let sum = 0
  let n = 0
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      if (g[i] < 40 || g[i] > 240) continue
      sum += Math.abs(4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w])
      n++
    }
  }
  return n ? sum / n / sd : 0
}

/* ---------- Deteksi ---------- */

/* Cari area berisi teks (bukan tepi kertas) lewat kerapatan gradien, lalu
   bungkus dengan kotak yang ikut berputar mengikuti kemiringan struk.
   Sengaja tidak memakai kontur/OpenCV: untuk OCR yang penting area teksnya,
   dan pendekatan ini tidak menambah ratusan KB wasm.

   Hasil: { quad, box, angle, area, score } dengan quad ternormalisasi 0..1,
   urut kiri-atas → kanan-atas → kanan-bawah → kiri-bawah. null bila gagal. */
export function detectDocument(img) {
  const { width: w, height: h } = img
  if (w < 40 || h < 40) return null
  const raw = toGray(img)
  /* Blur 3×3 dulu: butir sensor dan tekstur meja akan terbaca sebagai "teks"
     oleh Sobel kalau tidak dihaluskan. */
  const g = boxBlur(raw, w, h, 1)

  const grad = new Float32Array(w * h)
  let maxG = 0
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const gx = -g[i - w - 1] - 2 * g[i - 1] - g[i + w - 1] + g[i - w + 1] + 2 * g[i + 1] + g[i + w + 1]
      const gy = -g[i - w - 1] - 2 * g[i - w] - g[i - w + 1] + g[i + w - 1] + 2 * g[i + w] + g[i + w + 1]
      const m = Math.abs(gx) + Math.abs(gy)
      grad[i] = m
      if (m > maxG) maxG = m
    }
  }
  if (maxG < 32) return null

  const scaled = new Float32Array(grad.length)
  for (let i = 0; i < grad.length; i++) scaled[i] = (grad[i] * 255) / maxG
  const thr = Math.max(otsu(histogram(scaled)), maxG * 0.12)

  /* Kerjakan per blok 8×8: satu piksel noise tidak bisa lagi meregangkan
     kotak deteksi. */
  const B = 8
  const gx = Math.max(1, Math.floor(w / B))
  const gy = Math.max(1, Math.floor(h / B))
  const busy = new Uint8Array(gx * gy)
  for (let by = 0; by < gy; by++) {
    for (let bx = 0; bx < gx; bx++) {
      let hit = 0
      const y1 = by * B + B
      const x1 = bx * B + B
      for (let y = by * B; y < y1 && y < h; y++) {
        const row = y * w
        for (let x = bx * B; x < x1 && x < w; x++) if (grad[row + x] >= thr) hit++
      }
      if (hit >= B * B * 0.12) busy[by * gx + bx] = 1
    }
  }

  /* Ambil gugus terbesar saja — sisa noise di tepi meja dibuang. */
  const label = new Int32Array(gx * gy).fill(-1)
  let best = -1
  let bestSize = 0
  const stack = []
  let id = 0
  for (let start = 0; start < busy.length; start++) {
    if (!busy[start] || label[start] !== -1) continue
    let size = 0
    stack.push(start)
    label[start] = id
    while (stack.length) {
      const cell = stack.pop()
      size++
      const cxx = cell % gx
      const cyy = (cell - cxx) / gx
      for (const [nx, ny] of [[cxx - 1, cyy], [cxx + 1, cyy], [cxx, cyy - 1], [cxx, cyy + 1]]) {
        if (nx < 0 || ny < 0 || nx >= gx || ny >= gy) continue
        const n = ny * gx + nx
        if (busy[n] && label[n] === -1) {
          label[n] = id
          stack.push(n)
        }
      }
    }
    if (size > bestSize) {
      bestSize = size
      best = id
    }
    id++
  }
  if (best < 0 || bestSize < 12) return null

  /* Sudut dari sebaran blok, lalu dilipat ke [-45°, 45°]: persegi panjang
     portrait punya sumbu utama vertikal, dan memakai sudut 90° akan membuat
     kotaknya tertukar lebar/tinggi. */
  let n = 0
  let sx = 0
  let sy = 0
  for (let cell = 0; cell < label.length; cell++) {
    if (label[cell] !== best) continue
    const cxx = cell % gx
    const cyy = (cell - cxx) / gx
    sx += cxx
    sy += cyy
    n++
  }
  const cx = (sx / n + 0.5) * B
  const cy = (sy / n + 0.5) * B
  let sxx = 0
  let syy = 0
  let sxy = 0
  for (let cell = 0; cell < label.length; cell++) {
    if (label[cell] !== best) continue
    const cxx = cell % gx
    const cyy = (cell - cxx) / gx
    const dx = (cxx + 0.5) * B - cx
    const dy = (cyy + 0.5) * B - cy
    sxx += dx * dx
    syy += dy * dy
    sxy += dx * dy
  }
  let angle = 0.5 * Math.atan2(2 * sxy, sxx - syy)
  while (angle > Math.PI / 4) angle -= Math.PI / 2
  while (angle < -Math.PI / 4) angle += Math.PI / 2

  /* Rentang kotak diambil dari SEMUA blok ramai, bukan hanya gugus terbesar:
     gugus terbesar bisa terpotong saat struk miring (baris teks jadi bertangga),
     dan kotaknya lalu menyempit. Blok liar di tepi dibuang lewat persentil. */
  const ca = Math.cos(angle)
  const sa = Math.sin(angle)
  const us = []
  const vs = []
  for (let cell = 0; cell < busy.length; cell++) {
    if (!busy[cell]) continue
    const cxx = cell % gx
    const cyy = (cell - cxx) / gx
    const dx = (cxx + 0.5) * B - cx
    const dy = (cyy + 0.5) * B - cy
    us.push(dx * ca + dy * sa)
    vs.push(-dx * sa + dy * ca)
  }
  if (us.length < 8) return null
  us.sort((a, b) => a - b)
  vs.sort((a, b) => a - b)
  const pick = (arr, p) => arr[clamp(Math.round(p * (arr.length - 1)), 0, arr.length - 1)]
  const pad = B * 0.75
  const minU = pick(us, 0.005) - pad
  const maxU = pick(us, 0.995) + pad
  const minV = pick(vs, 0.005) - pad
  const maxV = pick(vs, 0.995) + pad

  const spanU = maxU - minU
  const spanV = maxV - minV
  if (spanU < 16 || spanV < 16) return null
  const area = (spanU * spanV) / (w * h)
  if (area < 0.02 || area > 0.995) return null

  const toXY = (u, v) => [
    clamp((cx + u * ca - v * sa) / w, 0, 1),
    clamp((cy + u * sa + v * ca) / h, 0, 1),
  ]
  const quad = [toXY(minU, minV), toXY(maxU, minV), toXY(maxU, maxV), toXY(minU, maxV)]

  const box = {
    x: Math.min(...quad.map((p) => p[0])),
    y: Math.min(...quad.map((p) => p[1])),
    w: 0,
    h: 0,
  }
  box.w = Math.max(...quad.map((p) => p[0])) - box.x
  box.h = Math.max(...quad.map((p) => p[1])) - box.y

  return { quad, box, angle, area, score: bestSize / (gx * gy) }
}

/* ---------- Perbaikan gambar ---------- */

/* Ratakan pencahayaan lalu pertajam.
   Foto HP sering membuat kertas masuk di luma ±130 (bukan 255) dengan cahaya
   tidak rata; Tesseract menentukan ambang hitam-putih untuk seluruh gambar,
   jadi huruf menempel ke kertas. Membagi dengan versi blur menghilangkan
   gradien cahaya itu tanpa menghilangkan huruf. */
export function enhanceImage(img) {
  const { width: w, height: h } = img
  const g = toGray(img)
  const radius = clamp(Math.min(w, h) / 22, 6, 48)

  const bg = boxBlur(g, w, h, radius)
  const flat = new Float32Array(w * h)
  for (let i = 0; i < flat.length; i++) flat[i] = clamp(g[i] - bg[i] + 205, 0, 255)

  const hist = histogram(flat)
  const lo = percentile(hist, flat.length, 0.02)
  const hi = percentile(hist, flat.length, 0.98)
  const span = Math.max(1, hi - lo)
  for (let i = 0; i < flat.length; i++) flat[i] = clamp(((flat[i] - lo) * 255) / span, 0, 255)

  /* Unsharp mask ringan: memulihkan sebagian foto yang agak blur. */
  const blur = boxBlur(flat, w, h, 1)
  const out = new Uint8ClampedArray(w * h * 4)
  for (let i = 0, p = 0; i < flat.length; i++, p += 4) {
    const v = clamp(flat[i] + 0.55 * (flat[i] - blur[i]), 0, 255)
    out[p] = out[p + 1] = out[p + 2] = v
    out[p + 3] = 255
  }
  return { data: out, width: w, height: h }
}

/* ---------- Perekat canvas (khusus browser) ---------- */

function drawTo(source, w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, w, h)
  return canvas
}

export function scaledSize(w, h, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(w, h))
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) }
}

/* Potong mengikuti quad (ikut kemiringan). quad ternormalisasi. */
export function cropQuad(source, quad, srcW, srcH) {
  const p = quad.map(([x, y]) => [x * srcW, y * srcH])
  const theta = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0])
  const edgeX = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1])
  const edgeY = Math.hypot(p[3][0] - p[0][0], p[3][1] - p[0][1])
  const w = Math.max(1, Math.round(edgeX))
  const h = Math.max(1, Math.round(edgeY))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingQuality = 'high'
  ctx.rotate(-theta)
  ctx.translate(-p[0][0], -p[0][1])
  ctx.drawImage(source, 0, 0)
  return canvas
}

/* JPEG (data URL) dari canvas untuk dikirim ke Avara AI. Sisi terpanjang dibatasi `maxSide`; kualitas
   diturunkan bertahap sampai muat di `limit` karakter. String kosong bila tidak ada yang muat. */
export function toJpegDataUrl(canvas, { maxSide = 1600, limit = 1_800_000 } = {}) {
  const { w, h } = scaledSize(canvas.width, canvas.height, maxSide)
  const src = w === canvas.width && h === canvas.height ? canvas : drawTo(canvas, w, h)
  for (const quality of [0.85, 0.75, 0.65, 0.5]) {
    const url = src.toDataURL('image/jpeg', quality)
    if (url.length <= limit) return url
  }
  return ''
}

/* Hasil deteksi kertas hanya dipakai memotong bila masuk akal. Bila kotaknya menempel ke tepi foto di dua
   sudut atau lebih, atau menutupi hampir seluruh foto, detektor kemungkinan menangkap latar atau tangan
   sebagai kertas: memotong dan memutar mengikutinya malah membuang sisi struk (mis. kolom nominal di kanan).
   Dalam kasus itu seluruh foto dipakai. */
export function cropTrusted(found, margin = 0.01) {
  if (!found?.quad) return false
  const onEdge = found.quad.filter(([x, y]) => x <= margin || x >= 1 - margin || y <= margin || y >= 1 - margin).length
  return onEdge < 2 && found.area <= 0.85
}

/* Siapkan foto untuk OCR: deteksi → potong → ratakan cahaya → perbesar bila
   terlalu kecil. Ketajaman diukur pada resolusi asli (bukan setelah diperbesar)
   karena interpolasi selalu menurunkan detail frekuensi tinggi. */
export async function prepare(blob, { maxSide = 2000 } = {}) {
  let bitmap
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('Foto tidak bisa dibaca (mungkin format HEIC). Coba screenshot struknya lalu pilih dari galeri.')
  }

  const small = scaledSize(bitmap.width, bitmap.height, 420)
  const probe = drawTo(bitmap, small.w, small.h)
  const found = detectDocument(probe.getContext('2d').getImageData(0, 0, small.w, small.h))

  const full = scaledSize(bitmap.width, bitmap.height, maxSide)
  const base = drawTo(bitmap, full.w, full.h)
  bitmap.close?.()

  let work = base
  let cropped = false
  if (found && found.area > 0.04 && cropTrusted(found)) {
    const cut = cropQuad(base, found.quad, full.w, full.h)
    /* Kalau hasil potong hampir seluas aslinya, tidak ada gunanya. */
    if (cut.width * cut.height < full.w * full.h * 0.96) {
      work = cut
      cropped = true
    }
  }

  const before = work.getContext('2d').getImageData(0, 0, work.width, work.height)
  const sharp = sharpness(before)
  const enhanced = enhanceImage(before)
  let out = document.createElement('canvas')
  out.width = enhanced.width
  out.height = enhanced.height
  out.getContext('2d').putImageData(new ImageData(enhanced.data, enhanced.width, enhanced.height), 0, 0)

  /* Sumber kecil (mis. kiriman WhatsApp) diperbesar supaya tinggi huruf
     masuk akal untuk LSTM; tanpa ini huruf ±10 px tetap tidak terbaca. */
  const longSide = Math.max(out.width, out.height)
  if (longSide < 1500) {
    const factor = Math.min(2, 1500 / longSide)
    out = drawTo(out, Math.round(out.width * factor), Math.round(out.height * factor))
  }

  /* `photo`: foto utuh berwarna (tanpa potong dan tanpa perataan) untuk dibaca Avara AI. */
  return { canvas: out, photo: base, sharp, detected: !!found, cropped, width: out.width, height: out.height }
}
