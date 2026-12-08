/* Tiga batang bulat penanda suara, dipakai pil suara (tahan) dan tombol mik di kolom ketik (dikte).
   Tingginya mengikuti `voice.level` (ref 0..1 dari useVoice), digambar langsung ke DOM lewat
   requestAnimationFrame tanpa state. Saat menunggu mikrofon siap batang bergerak sangat pelan supaya
   tidak tampak membeku. Warna dari `.voice-bar` (index.css); `color` menimpanya untuk latar lain,
   mis. putih di atas tombol aksen. `scale` < 1 untuk tombol kecil. */
import { useEffect, useRef } from 'react'

export const BAR_MIN = 8
const MAX = [20, 28, 22]

export default function VoiceBars({ voice, scale = 1, color = null, className = '' }) {
  const bars = useRef([])
  const vr = useRef(voice)
  vr.current = voice

  useEffect(() => {
    let raf = 0
    const t0 = performance.now()
    const frame = (now) => {
      const t = (now - t0) / 1000
      const lv = vr.current.level.current
      const amp = Math.max(Math.pow(lv, 0.8), vr.current.phase === 'wait' ? 0.1 : 0)
      bars.current.forEach((b, i) => {
        if (!b) return
        const w = 0.5 + 0.5 * Math.sin(t * (7 + i * 2.3) + i * 1.7)
        b.style.height = ((BAR_MIN + (MAX[i] - BAR_MIN) * (0.3 + 0.7 * w) * amp) * scale).toFixed(1) + 'px'
      })
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [scale])

  return (
    <span aria-hidden="true" className="flex h-7 items-center gap-1">
      {MAX.map((_, i) => (
        <i key={i} ref={(el) => { bars.current[i] = el }}
           className={'voice-bar block shrink-0 rounded-full ' + (scale < 1 ? 'w-1 ' : 'w-[5px] ') + className}
           style={{ height: Math.round(BAR_MIN * scale) + 'px', ...(color ? { background: color } : null) }} />
      ))}
    </span>
  )
}
