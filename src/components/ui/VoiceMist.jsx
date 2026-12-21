/* Kabut & gelombang Avara AI. Tiga lapis hiasan di belakang isi halaman (`z-index: -1`):
   - `.ai-wave`: empat pita garis tipis berwarna (atas, kanan, bawah, kiri) yang masuk dari tepi
     lalu bergulir pelan mengelilingi layar;
   - `.ai-mist-swell`: dua pita gelombang kabut di dasar yang tinggi/amplitudonya ikut `--mist-lv`;
   - `.ai-mist-blob`: gumpalan kabut buram yang naik-turun mengikuti `voice.level` (ref 0..1 dari
     useVoice, sama dengan VoiceBars).

   Gerak gumpalan memakai pegas per gumpalan (bukan lerp kaku) sehingga amplitudo, posisi, skala,
   dan putarannya mengalir dengan sedikit tunda dan tidak pernah patah saat suara naik-turun cepat.
   Semua disetel langsung ke DOM lewat requestAnimationFrame (~42 fps) tanpa state React.
   `--mist-lv` pada elemen induk dipakai pendar tepi kolom dikte (`.mist-glow` di asisten.css) dan
   kekuatan lapisan hiasan. Saat halaman tampil tanpa suara, kabut tetap bernapas pelan; saat AI
   berjalan (menunggu jawaban) ia berdenyut lebih terasa; saat dikte ia mengikuti suara.
   Pita tepi langsung tampil bersama gerak naik halaman; kabut dan loop rAF baru hidup setelah
   `ready` (slide selesai), supaya tidak berebut GPU dengan gerak naik.
   `running=false` menghentikan loop (halaman tertutup/tersembunyi). Gerak Mati / kurangi gerakan:
   satu bingkai diam, tanpa loop. Induknya harus `position` bukan static. */
import { useEffect, useRef } from 'react'
import { reduced, useGerak } from '../../lib/view/smooth'

const BLOBS = [
  { left: '-6%', size: 300, cls: 'is-a', lift: 62, gain: 1.0, k: 0.13, d: 0.34, w: 0.52, ph: 0.0 },
  { left: '16%', size: 328, cls: 'is-b', lift: 84, gain: 0.92, k: 0.105, d: 0.38, w: 0.68, ph: 1.7 },
  { left: '37%', size: 286, cls: 'is-c', lift: 74, gain: 1.04, k: 0.12, d: 0.35, w: 0.44, ph: 3.1 },
  { left: '58%', size: 336, cls: 'is-d', lift: 92, gain: 0.88, k: 0.1, d: 0.4, w: 0.6, ph: 4.4 },
  { left: '79%', size: 300, cls: 'is-e', lift: 68, gain: 0.98, k: 0.125, d: 0.36, w: 0.5, ph: 5.5 },
  { left: '94%', size: 260, cls: 'is-f', lift: 54, gain: 0.9, k: 0.11, d: 0.37, w: 0.74, ph: 0.9 },
]
const EDGES = ['top', 'right', 'bottom', 'left']
const STEP_MS = 24
/* Ubin 600 px yang ujung-ujungnya menyambung mulus (lereng sama), jadi dua salinan berjajar bisa
   digeser setengah lebar tanpa sambungan terlihat. */
const WAVE_LINE = 'M0 32 C 50 8 100 8 150 32 S 250 56 300 32 S 400 8 450 32 S 550 56 600 32'
const WAVE_LINE_ALT = 'M0 32 C 50 56 100 56 150 32 S 250 8 300 32 S 400 56 450 32 S 550 8 600 32'
const SWELL = 'M0 90 C 50 64 100 64 150 90 S 250 118 300 90 S 400 64 450 90 S 550 118 600 90 L600 160 L0 160 Z'

function EdgeWave({ side }) {
  return (
    <div className={'ai-wave is-' + side} aria-hidden="true">
      <div className="ai-wave-rot">
        <div className="ai-wave-track">
          {[0, 1].map((k) => (
            <svg key={k} viewBox="0 0 600 64" preserveAspectRatio="none" focusable="false" aria-hidden="true">
              <path className="ai-wave-line is-1" d={WAVE_LINE} />
              <path className="ai-wave-line is-2" d={WAVE_LINE_ALT} />
            </svg>
          ))}
        </div>
      </div>
    </div>
  )
}

function MistSwell() {
  return (
    <div className="ai-mist-swell" aria-hidden="true">
      <div className="ai-mist-swell-track">
        {[0, 1].map((k) => (
          <svg key={k} viewBox="0 0 600 160" preserveAspectRatio="none" focusable="false" aria-hidden="true">
            <path className="ai-mist-swell-fill is-2" d={SWELL} transform="translate(0 14)" />
            <path className="ai-mist-swell-fill is-1" d={SWELL} />
          </svg>
        ))}
      </div>
    </div>
  )
}

/* Satu gumpalan: amplitudo `ax` (0..~1,2) menggeser naik, melebar, memutar, dan menebal. */
function paintBlob(el, i, b, ax, t) {
  const dx = Math.sin(t * 0.55 + b.ph) * (24 + 42 * ax) + Math.sin(t * 1.07 + b.ph * 2.4) * (4 + 10 * ax)
  const dy = -ax * b.lift + Math.sin(t * 0.82 + b.ph) * (6 + 13 * ax)
  const sx = 0.68 + ax * (0.68 + i * 0.05) + Math.sin(t * 1.25 + b.ph * 1.3) * 0.035
  const sy = 0.7 + ax * (0.54 + (i % 3) * 0.06) + Math.sin(t * 1.05 + b.ph * 0.9) * 0.035
  const rot = Math.sin(t * 0.38 + b.ph) * (8 + ax * 16)
  el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0) rotate('
    + rot.toFixed(1) + 'deg) scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')'
  el.style.opacity = Math.min(1, 0.38 + ax * 0.62).toFixed(2)
}

export default function VoiceMist({ voice, active = false, busy = false, running = true, ready = true }) {
  const root = useRef(null)
  const bed = useRef(null)
  const blobs = useRef([])
  const states = useRef([])
  const vr = useRef(voice)
  const ar = useRef(active)
  const br = useRef(busy)
  const gerak = useGerak()
  vr.current = voice
  ar.current = active
  br.current = busy

  useEffect(() => {
    const el = root.current
    const host = el?.parentElement
    if (!el) return undefined
    /* `--mist-lv` ditulis ke elemen kabut sendiri (yang memakainya), BUKAN ke induk: variabel yang berganti
       di akar halaman membuat browser menghitung ulang gaya SELURUH isi halaman tiap frame. Induk hanya
       ikut selama dikte, karena pendar tepi kolom dikte (`.mist-glow`) membacanya dari sana. */
    let hostOn = false
    const setLv = (lv, forceHost = false) => {
      const v = lv.toFixed(3)
      el.style.setProperty('--mist-lv', v)
      if (forceHost || ar.current) { host?.style.setProperty('--mist-lv', v); hostOn = true }
      else if (hostOn) { host?.style.removeProperty('--mist-lv'); hostOn = false }
    }
    const clear = () => { el.style.removeProperty('--mist-lv'); host?.style.removeProperty('--mist-lv') }
    if (!running || !ready) return clear
    if (reduced()) {
      BLOBS.forEach((b, i) => {
        const node = blobs.current[i]
        if (node) paintBlob(node, i, b, 0.42 + (i % 3) * 0.1, 1.2 + i * 0.3)
      })
      if (bed.current) bed.current.style.opacity = '0.84'
      setLv(0.5, true)
      return clear
    }
    let raf = 0
    let last = 0
    let prev = 0
    let lv = 0.16
    const t0 = performance.now()
    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      if (now - last < STEP_MS) return
      const dt = prev ? Math.min(2.2, Math.max(0.4, (now - prev) / 16.67)) : 1
      prev = now
      last = now
      const t = (now - t0) / 1000
      const v = vr.current
      const act = ar.current
      const lvl = Math.max(0, Math.min(1, Number(v?.level?.current) || 0))
      const raw = act ? Math.pow(lvl, 0.78) : 0
      const pulse = act
        ? (v?.phase === 'wait' ? 0.13 : 0.065) + 0.025 * Math.sin(t * 1.8)
        : br.current
          ? 0.33 + 0.12 * Math.sin(t * 2.3)
          : 0.16 + 0.06 * Math.sin(t * 0.85)
      const target = Math.max(raw, pulse)
      lv += (target - lv) * Math.min(1, 0.18 * dt)
      BLOBS.forEach((b, i) => {
        const node = blobs.current[i]
        if (!node) return
        const s = states.current[i] || (states.current[i] = { x: 0, v: 0 })
        const wave = 0.72 + 0.28 * Math.sin(t * b.w + b.ph)
        const goal = Math.max(0, lv * wave) * b.gain
        s.v += ((goal - s.x) * b.k - s.v * b.d) * dt
        s.x += s.v * dt
        paintBlob(node, i, b, Math.max(0, Math.min(1.35, s.x)), t)
      })
      if (bed.current) bed.current.style.opacity = (0.58 + Math.min(1, lv) * 0.42).toFixed(2)
      setLv(lv)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); clear() }
  }, [running, ready, gerak])

  return (
    <div ref={root} aria-hidden="true" className="ai-mist">
      {EDGES.map((side) => <EdgeWave key={side} side={side} />)}
      {ready && (
        <>
          <div ref={bed} className="ai-mist-bed">
            {BLOBS.map((b, i) => (
              <i key={i} ref={(n) => { blobs.current[i] = n }} className={'ai-mist-blob ' + b.cls}
                 style={{ left: b.left, bottom: Math.round(-28 + i * 5) + 'px', width: b.size + 'px', height: b.size + 'px' }} />
            ))}
          </div>
          <MistSwell />
        </>
      )}
    </div>
  )
}
