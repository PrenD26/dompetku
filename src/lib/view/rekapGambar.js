import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

/* Gambar rekap digambar di canvas (bukan tangkapan layar), lalu dibagikan. `lines` = [[label, nilai]]. */
function gambar({ period, hero, heroLabel, lines }) {
  const c = document.createElement('canvas')
  c.width = 1080
  c.height = 1350
  const g = c.getContext('2d')
  const font = (w, s) => { g.font = `${w} ${s}px 'Plus Jakarta Sans', system-ui, sans-serif` }
  const text = (t, x, y, w, s, color) => { font(w, s); g.fillStyle = color; g.fillText(t, x, y, 1080 - x - 72) }
  g.fillStyle = '#E9F1FD'
  g.fillRect(0, 0, 1080, 1350)
  text('Rekap siklus', 72, 140, 800, 68, '#1B2A4A')
  text(period, 72, 200, 400, 38, '#4D5C7C')
  text(hero, 72, 440, 800, 150, '#2F5DB0')
  text(heroLabel, 72, 510, 600, 42, '#1B2A4A')
  lines.forEach(([label, value], i) => {
    const y = 580 + i * 210
    g.fillStyle = '#fff'
    g.beginPath()
    if (g.roundRect) g.roundRect(72, y, 936, 180, 48)
    else g.rect(72, y, 936, 180)
    g.fill()
    text(label, 128, y + 70, 400, 36, '#4D5C7C')
    text(value, 128, y + 135, 800, 52, '#1B2A4A')
  })
  text('Avara', 72, 1290, 800, 44, '#2F5DB0')
  return c
}

export async function bagikanRekap(data) {
  await document.fonts?.ready
  const canvas = gambar(data)
  const name = 'rekap-avara.png'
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
