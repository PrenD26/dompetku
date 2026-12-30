import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

const FONT = "'Plus Jakarta Sans', system-ui, sans-serif"
const W = 1080
const H = 1350

function kanvas() {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  const font = (w, s) => { g.font = `${w} ${s}px ${FONT}` }
  const text = (t, x, y, maxW, s, color, weight = 600) => {
    font(weight, s)
    let out = String(t ?? '')
    if (g.measureText(out).width > maxW) {
      while (out.length > 1 && g.measureText(out + '…').width > maxW) out = out.slice(0, -1)
      out = out.trimEnd() + '…'
    }
    g.fillStyle = color
    g.fillText(out, x, y)
  }
  g.fillStyle = '#E9F1FD'
  g.fillRect(0, 0, W, H)
  return { c, g, text }
}

function kartu(g, y, h) {
  g.fillStyle = '#fff'
  g.beginPath()
  if (g.roundRect) g.roundRect(72, y, 936, h, 48)
  else g.rect(72, y, 936, h)
  g.fill()
}

/* Gambar rekap siklus digambar di canvas (bukan tangkapan layar), lalu dibagikan. `lines` = [[label, nilai]]. */
function gambarRekap({ period, hero, heroLabel, lines }) {
  const { c, g, text } = kanvas()
  text('Rekap siklus', 72, 140, 900, 68, '#1B2A4A', 800)
  text(period, 72, 200, 900, 38, '#4D5C7C', 400)
  text(hero, 72, 440, 900, 150, '#2F5DB0', 800)
  text(heroLabel, 72, 510, 800, 42, '#1B2A4A', 600)
  lines.forEach(([label, value], i) => {
    const y = 580 + i * 210
    kartu(g, y, 180)
    text(label, 128, y + 70, 840, 36, '#4D5C7C', 400)
    text(value, 128, y + 135, 840, 52, '#1B2A4A', 800)
  })
  text('Avara', 72, 1290, 800, 44, '#2F5DB0', 800)
  return c
}

/* Gambar laporan bulanan: ringkasan siap bagikan. Semua teks sudah diformat pemanggil. */
function gambarLaporan({ period, net, netLabel, netNegatif = false, stat1, stat2, rows = [] }) {
  const { c, g, text } = kanvas()
  text('Laporan bulanan', 72, 126, 900, 64, '#1B2A4A', 800)
  text(period, 72, 186, 900, 38, '#4D5C7C', 400)

  kartu(g, 232, 306)
  text(netLabel, 124, 302, 832, 32, '#4D5C7C', 500)
  text(net, 124, 412, 832, 88, netNegatif ? '#B4443C' : '#2F5DB0', 800)
  text(stat1, 124, 458, 832, 30, '#1B2A4A', 600)
  text(stat2, 124, 502, 832, 30, '#4D5C7C', 500)

  rows.slice(0, 4).forEach(([label, value], i) => {
    const y = 568 + i * 154
    kartu(g, y, 140)
    text(label, 124, y + 50, 832, 30, '#4D5C7C', 500)
    text(value, 124, y + 104, 832, 44, '#1B2A4A', 700)
  })

  text('Avara', 72, 1300, 300, 40, '#2F5DB0', 800)
  g.textAlign = 'right'
  text('Tanpa transfer & investasi', 1008, 1300, 420, 26, '#4D5C7C', 500)
  g.textAlign = 'left'
  return c
}

export async function bagikanKanvas(canvas, name) {
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({ directory: Directory.Cache, path: name, data: canvas.toDataURL('image/png').split(',')[1] })
    await Share.share({ files: [uri] })
    return
  }
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'))
  const file = new File([blob], name, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export async function bagikanRekap(data) {
  await document.fonts?.ready
  return bagikanKanvas(gambarRekap(data), 'rekap-avara.png')
}

export async function bagikanLaporan(data) {
  await document.fonts?.ready
  return bagikanKanvas(gambarLaporan(data), data.name || 'laporan-avara.png')
}
