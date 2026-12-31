/* Gambar 1080x1920 satu kartu Wrapped (digambar di canvas, bukan tangkapan layar). */
import { TEMA } from '../finance/wrapped.js'
import { bagikanKanvas } from './rekapGambar.js'
import { seni } from './wrappedSeni.js'

const FONT = "'Plus Jakarta Sans', system-ui, sans-serif"

async function muatSeni(id) {
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(seni(id))
  await img.decode()
  return img
}

function gambar(slide, judul, art) {
  const c = document.createElement('canvas')
  c.width = 1080
  c.height = 1920
  const g = c.getContext('2d')
  const [bg, ...glow] = TEMA[slide.id]
  g.fillStyle = bg
  g.fillRect(0, 0, 1080, 1920)
  ;[[120, 260, 820], [1000, 900, 780], [260, 1740, 860]].forEach(([x, y, r], i) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, glow[i] + 'cc')
    grad.addColorStop(1, glow[i] + '00')
    g.fillStyle = grad
    g.fillRect(0, 0, 1080, 1920)
  })

  /* Teks dikecilkan sampai muat; tidak pernah dipotong di angka. */
  const text = (t, x, y, size, maxW = 912, weight = 800, alpha = 1) => {
    let s = size
    do { g.font = `${weight} ${s}px ${FONT}`; s -= 2 } while (g.measureText(t).width > maxW && s > 20)
    g.globalAlpha = alpha
    g.fillStyle = '#fff'
    g.fillText(t, x, y)
    g.globalAlpha = 1
  }
  const kotak = (x, y, w, h, alpha = 0.14) => {
    g.fillStyle = `rgba(255,255,255,${alpha})`
    g.beginPath()
    if (g.roundRect) g.roundRect(x, y, w, h, Math.min(36, h / 2, w / 2))
    else g.rect(x, y, w, h)
    g.fill()
  }

  text(judul, 84, 150, 42)
  g.drawImage(art, 250, 175, 580, 416)
  text(slide.title, 84, 680, 56)
  text(slide.big, 84, 850, 150)
  if (slide.note) text(slide.note, 84, 925, 40, 912, 600, 0.85)

  let y = 990
  slide.rank?.forEach((r, i) => {
    kotak(84, y, 912, 128)
    kotak(84, y, Math.max(128, 912 * r.ratio), 128, 0.2)
    text(`${i + 1}. ${r.name}`, 124, y + 80, 44, 660)
    g.textAlign = 'right'
    text(r.value, 956, y + 80, 40, 180, 600)
    g.textAlign = 'left'
    y += 148
  })
  slide.bars?.forEach((b, i) => {
    const h = Math.max(12, 520 * b.ratio)
    kotak(84 + i * 77, 1620 - h, 58, h, 0.85)
    text(b.label, 98 + i * 77, 1680, 34, 40, 600, 0.8)
  })
  slide.rows?.forEach(([label, value]) => {
    kotak(84, y, 912, 170)
    text(label, 128, y + 62, 34, 824, 600, 0.8)
    text(value, 128, y + 132, 58, 824)
    y += 190
  })
  text('Dibuat dengan Avara', 84, 1850, 36, 912, 700, 0.8)
  return c
}

/* `judul` tampil di kepala gambar; `kode` menamai berkas (mis. `wrapped-2026`, `perjalanan`). */
export async function bagikanWrapped(slide, judul, kode) {
  await document.fonts?.ready
  return bagikanKanvas(gambar(slide, judul, await muatSeni(slide.id)), `avara-${kode}-${slide.id}.png`)
}
