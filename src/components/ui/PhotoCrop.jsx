import { useEffect, useRef, useState } from 'react'
import { btn, btn2 } from '../../lib/view/ui'
import { useToastFrom } from '../../lib/view/toast'

const V = 280
const OUT = 720 // sebelumnya 256; unggah ulang supaya foto lama ikut tajam di layar besar

export default function PhotoCrop({ file, onCancel, onDone }) {
  const [bmp, setBmp] = useState(null)
  const [url, setUrl] = useState('')
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const drag = useRef(null)

  useEffect(() => {
    let alive = true
    const u = URL.createObjectURL(file)
    setUrl(u)
    createImageBitmap(file, { imageOrientation: 'from-image' })
      .then((b) => {
        if (!alive) return
        const base = Math.max(V / b.width, V / b.height)
        setBmp(b)
        setPos({ x: (V - b.width * base) / 2, y: (V - b.height * base) / 2 })
      })
      .catch(() => alive && setError('Gambar tidak bisa dibuka.'))
    return () => { alive = false; URL.revokeObjectURL(u) }
  }, [file])

  const base = bmp ? Math.max(V / bmp.width, V / bmp.height) : 1
  const scale = base * zoom
  const clamp = (p, s) => ({
    x: Math.min(0, Math.max(V - bmp.width * s, p.x)),
    y: Math.min(0, Math.max(V - bmp.height * s, p.y)),
  })

  const onZoom = (z) => {
    const s1 = base * z
    const cx = (V / 2 - pos.x) / scale
    const cy = (V / 2 - pos.y) / scale
    setZoom(z)
    setPos(clamp({ x: V / 2 - cx * s1, y: V / 2 - cy * s1 }, s1))
  }

  const down = (e) => {
    if (!bmp) return
    drag.current = { x: e.clientX, y: e.clientY, p: pos }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e) => {
    if (!drag.current) return
    const d = drag.current
    setPos(clamp({ x: d.p.x + e.clientX - d.x, y: d.p.y + e.clientY - d.y }, scale))
  }
  const up = () => { drag.current = null }

  const confirm = () => {
    const c = document.createElement('canvas')
    c.width = OUT
    c.height = OUT
    c.getContext('2d').drawImage(bmp, -pos.x / scale, -pos.y / scale, V / scale, V / scale, 0, 0, OUT, OUT)
    c.toBlob((b) => (b ? onDone(b) : setError('Gagal memproses gambar')), 'image/jpeg', 0.85)
  }

  return (
    <div>
      <h3 className="text-lg font-extrabold">Atur foto profil</h3>
      <p className="mt-1 text-sm text-muted">Geser foto untuk memilih bagian yang tampil, lalu perbesar dengan penggeser.</p>

      <div className="mt-4 flex justify-center">
        <div className="relative touch-none select-none overflow-hidden rounded-2xl bg-ink/10"
             style={{ width: V, height: V }}
             onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {bmp && (
            <img src={url} alt="" draggable={false}
                 style={{ position: 'absolute', left: pos.x, top: pos.y, width: bmp.width * scale, height: bmp.height * scale, maxWidth: 'none' }} />
          )}
          <div className="pointer-events-none absolute inset-0 rounded-full"
               style={{ boxShadow: '0 0 0 400px rgba(13,22,48,.55)' }} />
        </div>
      </div>

      <input type="range" min="1" max="3" step="0.01" value={zoom} disabled={!bmp}
             onChange={(e) => onZoom(Number(e.target.value))}
             aria-label="Perbesar foto" className="mt-4 w-full accent-brand-500" />
      <div className="mt-5 flex gap-2">
        <button className={btn} disabled={!bmp} onClick={confirm}>Simpan foto</button>
        <button className={btn2} onClick={onCancel}>Batal</button>
      </div>
    </div>
  )
}