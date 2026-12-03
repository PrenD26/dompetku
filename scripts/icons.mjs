// Render ikon PWA dari SVG sumber memakai Chrome headless (tanpa dependency baru).
// Jalankan: node scripts/icons.mjs
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { inflateSync } from 'node:zlib'

const CHROME = process.env.CHROME
  || 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const TILE = resolve('public/favicon.svg')      // logo dengan tile membulat
const BLEED = resolve('scripts/logo-bleed.svg') // latar penuh untuk maskable/iOS

const JOBS = [
  { src: TILE, out: 'public/favicon.png', size: 64, alpha: true },
  { src: TILE, out: 'public/pwa-192.png', size: 192, alpha: true },
  { src: TILE, out: 'public/pwa-512.png', size: 512, alpha: true },
  { src: BLEED, out: 'public/pwa-maskable-512.png', size: 512, alpha: false },
  // iOS memotong sudut sendiri, jadi harus full-bleed dan tanpa transparansi
  { src: BLEED, out: 'public/apple-touch-icon.png', size: 180, alpha: false },
]

const dataUri = (p) => 'data:image/svg+xml;base64,' + readFileSync(p).toString('base64')

const page = (uri, size) => `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;width:${size}px;height:${size}px;overflow:hidden;background:transparent}
img{display:block;width:${size}px;height:${size}px}
</style></head><body><img src="${uri}" alt=""></body></html>`

const pngSize = (file) => {
  const b = readFileSync(file)
  const i = b.indexOf('IHDR')
  if (b.toString('ascii', 1, 4) !== 'PNG' || i < 0) throw new Error(`${file} bukan PNG`)
  return { w: b.readUInt32BE(i + 4), h: b.readUInt32BE(i + 8), colorType: b[i + 13] }
}

/* Baca balik PNG (tanpa dependency) untuk memastikan gambarnya benar-benar
   ter-render: sudut transparan untuk ikon bertile, opaque untuk maskable. */
const decode = (file) => {
  const b = readFileSync(file)
  let p = 8, w = 0, h = 0, ctype = 0
  const idat = []
  while (p < b.length) {
    const len = b.readUInt32BE(p)
    const type = b.toString('ascii', p + 4, p + 8)
    const data = b.subarray(p + 8, p + 8 + len)
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ctype = data[9] }
    else if (type === 'IDAT') idat.push(data)
    else if (type === 'IEND') break
    p += 12 + len
  }
  const ch = ctype === 6 ? 4 : 3
  const stride = w * ch
  const raw = inflateSync(Buffer.concat(idat))
  const px = Buffer.alloc(h * stride)
  const paeth = (a, bb, c) => {
    const q = a + bb - c
    const pa = Math.abs(q - a), pb = Math.abs(q - bb), pc = Math.abs(q - c)
    return pa <= pb && pa <= pc ? a : pb <= pc ? bb : c
  }
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? px[y * stride + x - ch] : 0
      const up = y > 0 ? px[(y - 1) * stride + x] : 0
      const c = x >= ch && y > 0 ? px[(y - 1) * stride + x - ch] : 0
      let v = raw[y * (stride + 1) + 1 + x]
      if (f === 1) v += a
      else if (f === 2) v += up
      else if (f === 3) v += (a + up) >> 1
      else if (f === 4) v += paeth(a, up, c)
      px[y * stride + x] = v & 255
    }
  }
  return { w, h, ch, px }
}

const inspect = (file) => {
  const { w, h, ch, px } = decode(file)
  const at = (x, y) => {
    const i = (y * w + x) * ch
    return ch === 4 ? [px[i], px[i + 1], px[i + 2], px[i + 3]] : [px[i], px[i + 1], px[i + 2], 255]
  }
  let opaque = 0, total = 0, blue = 0
  const colors = new Set()
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const [r, g, bb, a] = at(x, y)
      total++
      if (a > 8) {
        opaque++
        colors.add((r >> 3) << 10 | (g >> 3) << 5 | bb >> 3)
        if (bb > 180 && r < 140 && bb - r > 60) blue++
      }
    }
  }
  const corner = at(1, 1)
  const center = at(w >> 1, h >> 1)
  console.log(`  opaque ${Math.round((opaque / total) * 100)}% · biru ${Math.round((blue / total) * 100)}% · warna ${colors.size} · sudut [${corner.join(',')}] · tengah [${center.join(',')}]`)
  if (colors.size < 20) throw new Error(`${file}: gambar hampir kosong`)
  if (blue / total < 0.05) throw new Error(`${file}: huruf A tidak ter-render`)
}

const render = ({ src, out, size, alpha }) => {
  const dir = mkdtempSync(join(tmpdir(), 'avara-icon-'))
  const file = join(dir, 'icon.html')
  writeFileSync(file, page(dataUri(src), size))
  const args = [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    '--no-default-browser-check', '--force-device-scale-factor=1',
    `--user-data-dir=${join(dir, 'profile')}`,
    `--window-size=${size},${size}`,
    `--screenshot=${resolve(out)}`,
  ]
  if (alpha) args.push('--default-background-color=00000000')
  args.push('file:///' + file.replace(/\\/g, '/'))
  try {
    execFileSync(CHROME, args, { stdio: 'pipe' })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  const info = pngSize(out)
  if (info.w !== size || info.h !== size) {
    throw new Error(`${out}: ukuran ${info.w}x${info.h}, seharusnya ${size}x${size}`)
  }
  console.log(`${out}  ${info.w}x${info.h}  warna=${info.colorType === 6 ? 'RGBA' : 'RGB'}`)
  inspect(out)
}

for (const job of JOBS) render(job)
