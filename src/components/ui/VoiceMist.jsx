/* Kabut berwarna di dasar halaman Avara AI saat dikte: empat gumpalan buram naik dan membesar mengikuti
   `voice.level` (ref 0..1 dari useVoice, sama dengan VoiceBars). Digambar langsung ke DOM lewat
   requestAnimationFrame (~30 fps) tanpa state, jadi tidak membuat React merender ulang. Saat hening hanya
   "bernapas" pelan; saat menunggu mikrofon siap diberi lantai kecil supaya tidak tampak membeku.
   Juga menyetel `--mist-lv` pada elemen induk untuk pendar tepi kolom dikte (`.mist-glow` di asisten.css).
   Gerak Mati / kurangi gerakan: satu bingkai diam, tanpa loop. Induknya harus `position` bukan static;
   kabut memakai z-index -1 supaya tampil di bawah isi halaman. */
import { useEffect, useRef } from 'react'
import { reduced } from '../../lib/view/smooth'

const BLOBS = [
  { left: '-2%', size: 290, cls: 'is-a' },
  { left: '24%', size: 310, cls: 'is-b' },
  { left: '50%', size: 300, cls: 'is-c' },
  { left: '70%', size: 280, cls: 'is-d' },
]
const STEP_MS = 33

function paint(root, blobs, host, t, lv) {
  blobs.forEach((b, i) => {
    if (!b) return
    const band = Math.max(0, Math.min(1, lv * (0.7 + 0.5 * Math.sin(t * 3.1 + i * 2.1))))
    const dx = Math.sin(t * 0.6 + i * 1.7) * (28 + 30 * lv)
    const dy = -band * (70 + i * 16) + Math.sin(t * 0.9 + i) * 8
    const s = 0.72 + band * (0.75 + i * 0.08) + Math.sin(t * 1.1 + i) * 0.04
    b.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + s.toFixed(3) + ')'
    b.style.opacity = (0.55 + band * 0.45).toFixed(2)
  })
  root.style.opacity = (0.5 + lv * 0.5).toFixed(2)
  host?.style.setProperty('--mist-lv', lv.toFixed(3))
}

export default function VoiceMist({ voice }) {
  const root = useRef(null)
  const blobs = useRef([])
  const vr = useRef(voice)
  vr.current = voice

  useEffect(() => {
    const el = root.current
    const host = el?.parentElement
    if (!el) return undefined
    if (reduced()) {
      paint(el, blobs.current, host, 1.2, 0.55)
      return () => host?.style.removeProperty('--mist-lv')
    }
    let raf = 0
    let last = 0
    let lv = 0.1
    const t0 = performance.now()
    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      if (now - last < STEP_MS) return
      last = now
      const v = vr.current
      const target = Math.max(Math.pow(v.level.current || 0, 0.8), v.phase === 'wait' ? 0.1 : 0)
      lv += (target - lv) * 0.28
      paint(el, blobs.current, host, (now - t0) / 1000, lv)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); host?.style.removeProperty('--mist-lv') }
  }, [])

  return (
    <div ref={root} aria-hidden="true" className="ai-mist">
      {BLOBS.map((b, i) => (
        <i key={i} ref={(n) => { blobs.current[i] = n }} className={'ai-mist-blob ' + b.cls}
           style={{ left: b.left, bottom: Math.round(-30 + i * 6) + 'px', width: b.size + 'px', height: b.size + 'px' }} />
      ))}
    </div>
  )
}
