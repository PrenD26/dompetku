import { useState } from 'react'
import { hexToHsv, hsvToHex } from '../../lib/view/theme'
import { input } from '../../lib/view/ui'

const SIZE = 208
const R = SIZE / 2 - 10
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const base = (p) => ({ h: p.h, s: clamp(p.s, 0.15, 1), v: clamp(p.v, 0.15, 0.92) })

export default function ColorPicker({ value, onChange }) {
  const [hsv, setHsv] = useState(() => hexToHsv(value))
  const [text, setText] = useState(value.toLowerCase())
  const { h, s, v } = hsv

  const emit = (next) => {
    setHsv(next)
    const hex = hsvToHex(next.h, next.s, next.v)
    setText(hex)
    onChange(hex)
  }

  const fromWheel = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const dx = e.clientX - (r.left + r.width / 2)
    const dy = e.clientY - (r.top + r.height / 2)
    let hue = (Math.atan2(dy, dx) * 180) / Math.PI
    if (hue < 0) hue += 360
    emit(base({ h: hue, s: Math.min(1, Math.hypot(dx, dy) / (r.width / 2 - 10)), v }))
  }

  const fromBar = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    emit(base({ h, s, v: (e.clientX - r.left) / r.width }))
  }

  /* Satu jalur untuk mouse, sentuh, dan pen */
  const down = (fn) => (e) => { e.currentTarget.setPointerCapture(e.pointerId); fn(e) }
  const move = (fn) => (e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) fn(e) }
  const up = (e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId) }

  const onWheelKey = (e) => {
    const step = e.shiftKey ? 12 : 3
    let next = null
    if (e.key === 'ArrowLeft') next = base({ h: h - step, s, v })
    else if (e.key === 'ArrowRight') next = base({ h: h + step, s, v })
    else if (e.key === 'ArrowUp') next = base({ h, s: s + 0.03, v })
    else if (e.key === 'ArrowDown') next = base({ h, s: s - 0.03, v })
    if (!next) return
    e.preventDefault()
    emit(next)
  }

  const onBarKey = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    emit(base({ h, s, v: v + (e.key === 'ArrowRight' ? 0.03 : -0.03) }))
  }

  const onText = (raw) => {
    const t = raw.startsWith('#') ? raw : '#' + raw
    setText(t.slice(0, 7))
    if (/^#[0-9a-f]{6}$/i.test(t)) {
      const next = hexToHsv(t)
      setHsv(next)
      onChange(t.toLowerCase())
    }
  }

  const rad = (h * Math.PI) / 180
  const color = hsvToHex(h, s, v)

  return (
    <div className="select-none">
      <div className="flex justify-center">
        <div role="slider" tabIndex={0} aria-label="Roda warna"
             aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(h)}
             aria-valuetext={`Hue ${Math.round(h)} derajat, saturasi ${Math.round(s * 100)} persen`}
             onKeyDown={onWheelKey} onPointerDown={down(fromWheel)} onPointerMove={move(fromWheel)}
             onPointerUp={up} onPointerCancel={up}
             style={{
               width: SIZE, height: SIZE, touchAction: 'none',
               background: 'conic-gradient(from 90deg, #FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)',
             }}
             className="relative cursor-crosshair rounded-full outline-offset-4">
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full"
                style={{ background: 'radial-gradient(circle closest-side, #fff 0%, rgba(255,255,255,0) 100%)' }} />
          <span aria-hidden="true"
                style={{
                  left: SIZE / 2 + Math.cos(rad) * R * s,
                  top: SIZE / 2 + Math.sin(rad) * R * s,
                  background: color,
                }}
                className="pointer-events-none absolute h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_0_0_1px_rgba(0,0,0,.35),0_2px_6px_rgba(0,0,0,.35)]" />
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-1.5 text-[12px] font-semibold text-muted">Kecerahan</div>
        <div role="slider" tabIndex={0} aria-label="Kecerahan" aria-valuemin={15} aria-valuemax={92}
             aria-valuenow={Math.round(v * 100)} onKeyDown={onBarKey}
             onPointerDown={down(fromBar)} onPointerMove={move(fromBar)} onPointerUp={up} onPointerCancel={up}
             style={{ touchAction: 'none', background: `linear-gradient(90deg, #000, ${hsvToHex(h, s, 1)})` }}
             className="relative h-6 cursor-pointer rounded-full ring-1 ring-line outline-offset-4">
          <span aria-hidden="true"
                style={{ left: `${v * 100}%`, background: color }}
                className="pointer-events-none absolute top-1/2 h-[22px] w-[22px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_0_0_1px_rgba(0,0,0,.3),0_2px_6px_rgba(0,0,0,.3)]" />
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <span aria-hidden="true" className="h-10 w-10 shrink-0 rounded-full ring-1 ring-line" style={{ background: color }} />
        <input className={input + ' font-mono uppercase'} value={text} onChange={(e) => onText(e.target.value)}
               aria-label="Kode warna hex" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={7} />
      </div>
    </div>
  )
}
