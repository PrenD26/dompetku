import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

/* Bilah progres. Dua varian:
   - `flat` (bawaan): kapsul lurus, dipakai di daftar dan kartu kecil.
   - `wave`: gelombang Material 3 Expressive untuk kartu yang jadi fokus layar.
     Gelombang mengalir pelan (`animate={false}` untuk mematikannya). Aliran berhenti
     selagi bilah di luar layar atau tab tidak aktif. Amplitudo mengecil di awal dan
     menjadi 0 di 100%, jadi tujuan yang tercapai tampil lurus dan diam. Mode
     gerak-kurang mematikan aliran. */

const H = 14          // tinggi area (px)
const STROKE = 4      // tebal garis
const AMP = 2.6       // simpangan gelombang
const LEN = 26        // panjang satu gelombang
const GAP = 5         // celah antara indikator dan jalur sisa

const clamp = (v) => Math.max(0, Math.min(100, Number(v) || 0))
const reduced = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function FlatBar({ value, tone, thin, onHero }) {
  const [w, setW] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setW(clamp(value)))
    return () => cancelAnimationFrame(id)
  }, [value])
  return (
    <div className={'pbar ' + (onHero ? 'pbar-hero ' : '') + (thin ? '!h-1.5' : '')}
         role="progressbar" aria-valuenow={Math.round(value || 0)} aria-valuemin={0} aria-valuemax={100}>
      <div className={'pfill ' + tone} style={{ width: w + '%' }} />
    </div>
  )
}

/** Nilai yang meluncur halus ke target (0,7 dtk), seperti transisi lebar bilah lurus. */
function useTween(target) {
  const [shown, setShown] = useState(0)
  const cur = useRef(0)
  useEffect(() => {
    if (reduced()) { cur.current = target; setShown(target); return undefined }
    const from = cur.current
    const t0 = performance.now()
    let id
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 700)
      cur.current = from + (target - from) * (1 - (1 - k) ** 3)
      setShown(cur.current)
      if (k < 1) id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [target])
  return shown
}

/** Titik-titik garis gelombang dari x0 sampai x1, fase dihitung dari x0. */
function wavePath(x0, x1, amp, from = x0) {
  const cy = H / 2
  const pts = []
  for (let x = from; x < x1; x += 2) pts.push([x, cy + amp * Math.sin((2 * Math.PI * (x - x0)) / LEN)])
  pts.push([x1, cy + amp * Math.sin((2 * Math.PI * (x1 - x0)) / LEN)])
  return 'M' + pts.map(([x, y]) => x.toFixed(1) + ' ' + y.toFixed(2)).join('L')
}

function WaveBar({ value, tone, onHero, animate }) {
  const ref = useRef(null)
  const clipId = 'pw' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const [w, setW] = useState(0)
  const [paused, setPaused] = useState(false)
  const pct = useTween(clamp(value))

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    setW(el.clientWidth)
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  /* Aliran berhenti bila bilah di luar layar atau tab disembunyikan; dilanjutkan, bukan diulang. */
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    let inView = true
    let tabOn = !document.hidden
    const sync = () => setPaused(!(inView && tabOn))
    const io = typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync() })
    io?.observe(el)
    const onVis = () => { tabOn = !document.hidden; sync() }
    document.addEventListener('visibilitychange', onVis)
    return () => { io?.disconnect(); document.removeEventListener('visibilitychange', onVis) }
  }, [])

  const R = STROKE / 2
  const cy = H / 2
  const end = (w * pct) / 100
  const full = pct >= 99.95
  const xi = full ? w : Math.max(0, end - GAP / 2)          // ujung indikator
  const t0 = end + GAP / 2 + R                              // awal garis jalur sisa
  const t1 = w - R
  const drawInd = xi >= STROKE
  const drawTrack = !full && t1 - t0 >= 2
  /* Simpangan: nol di awal dan di 100%, penuh di antaranya. */
  const amp = AMP * Math.min(1, pct / 8) * Math.min(1, (100 - pct) / 6)
  const a = R, b = Math.max(R, xi - R)
  /* Tanpa simpangan (0% atau 100%) tidak ada yang perlu mengalir: garis lurus berujung bulat. */
  const moving = animate && !reduced() && amp >= 0.05
  const name = tone.replace(/^pfill-?/, '')

  return (
    <div ref={ref} className={'pwave ' + (onHero ? 'pwave-hero' : '')} data-tone={name} {...(paused ? { 'data-paused': '' } : {})}
         role="progressbar" aria-valuenow={Math.round(clamp(value))} aria-valuemin={0} aria-valuemax={100}>
      {w > 0 && (
        <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true" style={{ display: 'block' }}>
          {drawTrack && <line className="pwave-track" x1={t0} x2={t1} y1={cy} y2={cy} strokeWidth={STROKE} strokeLinecap="round" />}
          {drawTrack && t1 - t0 >= 12 && <circle className="pwave-dot" cx={t1} cy={cy} r={1.6} />}
          {drawInd && !moving && (
            <path className="pwave-ind" d={amp < 0.05 ? `M${a} ${cy}H${b}` : wavePath(a, b, amp)}
                  fill="none" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" />
          )}
          {drawInd && moving && (
            <>
              <clipPath id={clipId}><rect x="0" y="0" width={xi} height={H} /></clipPath>
              <g clipPath={`url(#${clipId})`}>
                <g className="pwave-move" style={{ '--wl': LEN + 'px' }}>
                  <path className="pwave-ind" d={wavePath(a, b, amp, a - LEN)}
                        fill="none" strokeWidth={STROKE} strokeLinejoin="round" />
                </g>
              </g>
            </>
          )}
        </svg>
      )}
    </div>
  )
}

export default function ProgressBar({ value, tone = '', thin = false, onHero = false, variant = 'flat', animate = true }) {
  return variant === 'wave'
    ? <WaveBar value={value} tone={tone} onHero={onHero} animate={animate} />
    : <FlatBar value={value} tone={tone} thin={thin} onHero={onHero} />
}
