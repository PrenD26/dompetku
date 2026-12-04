/* Animasi suara untuk kolom cari saat mikrofon aktif (Dashboard dan panel Cari).

   - `VoiceWave`: deretan batang tipis yang naik-turun mengikuti `voice.level` (lihat useVoice). Saat
     pengguna diam levelnya 0 dan batang mengecil jadi titik-titik; saat bicara batang membentuk
     gelombang yang bergeser. Digambar langsung ke DOM lewat requestAnimationFrame, tidak lewat state.
   - Jumlah batang menyesuaikan lebar yang tersedia (batang tetap 3px), jadi gelombang tidak pernah
     lebih lebar dari kolom cari dan tidak terpotong di tepinya; kedua ujungnya juga memudar halus.
   Tombol mikrofon sendiri tidak berdenyut: hanya berubah warna saat aktif.

   Gaya (`.voice-*`) ada di index.css. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const MAX_BARS = 34
const MIN_BARS = 9
const BAR_W = 3
const GAP = 3
const MIN_H = 3
/* Bentuk dasar: tengah lebih tinggi dari tepi, supaya terbaca sebagai satu gelombang. */
const envelope = (i, n) => {
  const x = (i / (n - 1)) * 2 - 1
  return 0.25 + 0.75 * Math.pow(Math.cos((x * Math.PI) / 2), 1.4)
}
/* Banyak batang yang muat di lebar `w` (tanpa melebihi lebar itu). */
const fit = (w) => Math.max(MIN_BARS, Math.min(MAX_BARS, Math.floor((w + GAP) / (BAR_W + GAP))))
const FADE = 'linear-gradient(to right, transparent 0, #000 14%, #000 86%, transparent 100%)'

export function VoiceWave({ voice, className = '', onClick }) {
  const box = useRef(null)
  const bars = useRef([])
  const live = voice.on
  const [n, setN] = useState(24)
  const nr = useRef(n)
  nr.current = n
  /* `voice` adalah objek baru tiap render; loop membaca yang terbaru lewat ref supaya tidak diulang dari awal. */
  const vr = useRef(voice)
  vr.current = voice

  /* Ukur lebar sebelum digambar (tanpa kedipan), lalu ikuti perubahannya (putar layar, keyboard). */
  useLayoutEffect(() => {
    if (!live || !box.current) return undefined
    const el = box.current
    const measure = () => setN(fit(el.clientWidth))
    measure()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [live])

  useEffect(() => {
    if (!live || !box.current) return undefined
    const el = box.current
    let raf = 0
    let h = el.clientHeight
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { h = el.clientHeight })
    ro?.observe(el)
    const t0 = performance.now()
    const frame = (now) => {
      const t = (now - t0) / 1000
      const lv = vr.current.level.current
      /* Menunggu mikrofon siap: batang bergerak sangat pelan supaya tidak tampak membeku. */
      const amp = Math.max(Math.pow(lv, 0.8), vr.current.phase === 'wait' ? 0.12 : 0)
      const max = Math.max(MIN_H, h * 0.78)
      const cnt = nr.current
      for (let i = 0; i < cnt; i++) {
        const b = bars.current[i]
        if (!b) continue
        /* Dua gelombang berjalan berbeda kecepatan: hasilnya tampak acak tapi tetap mulus. */
        const w = 0.5 + 0.5 * Math.sin(i * 0.62 - t * 9) * Math.cos(i * 0.21 + t * 3.1)
        const k = envelope(i, cnt) * (0.35 + 0.65 * Math.abs(w)) * amp
        b.style.height = (MIN_H + (max - MIN_H) * k).toFixed(1) + 'px'
        b.style.opacity = (0.45 + 0.55 * Math.min(1, k * 1.6 + (vr.current.phase === 'listen' ? 0.15 : 0))).toFixed(2)
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro?.disconnect()
    }
  }, [live])

  if (!live) return null
  bars.current.length = n
  return (
    <button type="button" onClick={onClick ?? voice.toggle} aria-label="Berhenti mendengarkan"
            className={'voice-wave flex h-full min-w-0 flex-1 cursor-pointer items-center justify-center overflow-hidden rounded-full px-3 ' + className}>
      <span ref={box} aria-hidden="true" className="flex h-full min-w-0 flex-1 items-center justify-center overflow-hidden"
            style={{ gap: GAP + 'px', WebkitMaskImage: FADE, maskImage: FADE }}>
        {Array.from({ length: n }, (_, i) => (
          <i key={i} ref={(el) => { bars.current[i] = el }} className="voice-bar block shrink-0 rounded-full"
             style={{ width: BAR_W + 'px', height: MIN_H + 'px' }} />
        ))}
      </span>
      <span role="status" className="sr-only">{voice.phase === 'listen' ? 'Bicara sekarang' : 'Menunggu mikrofon'}</span>
    </button>
  )
}
