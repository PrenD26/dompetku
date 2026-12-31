import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { TEMA, computeWrappedStats, wrappedSlides } from '../../lib/finance/wrapped'
import { seni } from '../../lib/view/wrappedSeni'
import Logo, { LogoMark } from '../ui/Logo'
import { rekapPerjalanan, slidePerjalanan } from '../../lib/finance/rekapPerjalanan'
import { bagikanWrapped } from '../../lib/view/wrappedGambar'
import { useViewLayer } from '../../lib/view/history'
import { lockScroll, unlockScroll } from '../../lib/view/scrolllock'
import { useFocusTrap } from '../../lib/view/focus'
import { getGerak } from '../../lib/view/gerak'
import { useMasked } from '../../lib/util/format'
import './wrapped.css'

const nf = new Intl.NumberFormat('id-ID')

/* Angka naik dari 0 saat kartu muncul. */
function Hitung({ to, suffix = '' }) {
  const [v, setV] = useState(() => (getGerak() === 'mati' ? to : 0))
  useEffect(() => {
    if (getGerak() === 'mati') return undefined
    let raf
    const t0 = performance.now()
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / 1100)
      setV(Math.round(to * (1 - (1 - p) ** 3)))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to])
  return nf.format(v) + suffix
}

function Cerita({ onClose, data }) {
  const ref = useRef(null)
  const press = useRef(null)
  const [idx, setIdx] = useState(0)
  const [paused, setPaused] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [error, setError] = useState('')
  const globalMasked = useMasked()
  const [masked, setMasked] = useState(globalMasked)
  /* Satu penampil untuk dua cerita: Wrapped setahun dan rekap satu perjalanan. */
  const trip = data.trip
  const stats = useMemo(() => (trip ? rekapPerjalanan(trip, data.txs) : computeWrappedStats(data)), [data, trip])
  const slides = useMemo(() => (trip ? slidePerjalanan(stats, { masked }) : wrappedSlides(stats, { masked })), [stats, masked, trip])
  const kosong = stats.totalTx === 0
  const judul = trip ? 'Rekap perjalanan' : `Avara Wrapped ${stats.year}`
  const kode = trip ? 'perjalanan' : `wrapped-${stats.year}`
  const at = Math.min(idx, slides.length - 1)
  const slide = slides[at]
  const [bg, a, b, c] = TEMA[slide.id]
  const last = at === slides.length - 1

  const go = (n) => { setError(''); setIdx(Math.max(0, Math.min(slides.length - 1, n))) }

  useFocusTrap(ref, true)
  useEffect(() => { lockScroll(); return unlockScroll }, [])
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setIdx((v) => Math.min(slides.length - 1, v + 1))
      if (e.key === 'ArrowLeft') setIdx((v) => Math.max(0, v - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, slides.length])

  /* Ketuk kiri = mundur, ketuk kanan = maju, tahan = jeda. */
  const down = () => { press.current = Date.now(); setPaused(true) }
  const up = (e) => {
    setPaused(false)
    if (press.current == null || Date.now() - press.current > 300) return
    const box = e.currentTarget.getBoundingClientRect()
    go(e.clientX - box.left < box.width / 3 ? at - 1 : at + 1)
    press.current = null
  }
  const cancel = () => { press.current = null; setPaused(false) }

  const share = async () => {
    setSharing(true)
    setError('')
    try {
      await bagikanWrapped(slide, judul, kode)
    } catch (e) {
      if (e?.name !== 'AbortError' && !/cancel/i.test(e?.message ?? '')) setError('Gambar gagal dibagikan. Coba sekali lagi.')
    } finally {
      setSharing(false)
    }
  }

  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label={judul} className="wr">
      <div className={'wr-stage' + (paused || sharing ? ' is-paused' : '')} style={{ backgroundColor: bg, '--a': a, '--b': b, '--c': c }}>
        <div className="wr-glow" aria-hidden="true"><i /><i /><i /></div>
        <div className="wr-marks" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ '--i': i }}><LogoMark size={28 + (i % 3) * 18} /></span>)}
        </div>
        {/* Sapuan chevron Avara tiap ganti kartu, dan konfeti di dua kartu puncak. */}
        <div key={'w' + slide.id} className="wr-wipe" aria-hidden="true"><i /><i /><i /></div>
        {['tumbuh', 'rekap', 'tbudget', 'trekap'].includes(slide.id) && (
          <div key={'k' + slide.id} className="wr-confetti" aria-hidden="true">
            {Array.from({ length: 24 }, (_, i) => <i key={i} style={{ '--i': i, left: `${(i * 41) % 100}%`, background: ['#fff', '#ffd34d', a, c][i % 4] }} />)}
          </div>
        )}

        <header className="wr-head">
          {!kosong && (
            <div className="wr-progress" aria-hidden="true">
              {slides.map((s, i) => (
                <span key={s.id} className={i < at ? 'is-done' : ''}>
                  {i === at && <b style={{ animationDuration: '6s' }} onAnimationEnd={() => !last && go(at + 1)} />}
                </span>
              ))}
            </div>
          )}
          <div className="wr-bar">
            <Logo size={28} crop />
            <strong>{judul}</strong>
            <button type="button" onClick={() => setMasked((m) => !m)} aria-pressed={masked} className="wr-chip">
              {masked ? 'Tampilkan' : 'Samarkan'}
            </button>
            <button type="button" onClick={onClose} aria-label="Tutup" className="wr-close">✕</button>
          </div>
        </header>

        {kosong ? (
          <div className="wr-body">
            <h2>{trip ? 'Belum ada pengeluaran terhubung' : `Belum ada cerita di ${stats.year}`}</h2>
            <p>{trip ? 'Centang pengeluaran pada perjalanan ini, lalu buka lagi rekapnya.' : 'Catat pemasukan atau pengeluaran dulu, lalu buka lagi Wrapped-mu.'}</p>
          </div>
        ) : (
          <div key={slide.id} className={'wr-body wr-' + slide.id} aria-live="polite"
               onPointerDown={down} onPointerUp={up} onPointerCancel={cancel} onPointerLeave={cancel}>
            <div className="wr-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: seni(slide.id) }} />
            <h2>{slide.title}</h2>
            <div className={'wr-big' + (slide.big.length > 9 ? ' is-long' : '')}>
              {slide.count != null ? <Hitung to={slide.count} suffix={slide.suffix} /> : slide.big}
            </div>
            {slide.note && <p>{slide.note}</p>}
            {slide.rank && (
              <ol className="wr-rank">
                {slide.rank.map((r, i) => (
                  <li key={r.name} style={{ '--i': i }}>
                    <i style={{ width: `${r.ratio * 100}%` }} />
                    <span>{i + 1}. {r.name}</span><em>{r.value}</em>
                  </li>
                ))}
              </ol>
            )}
            {slide.bars && (
              <div className="wr-chart" aria-hidden="true">
                {slide.bars.map((m, i) => (
                  <div key={i} style={{ '--i': i }}><i style={{ height: `${Math.max(3, m.ratio * 100)}%` }} /><span>{m.label}</span></div>
                ))}
              </div>
            )}
            {slide.rows?.length > 0 && (
              <dl className="wr-rows">
                {slide.rows.map(([label, value], i) => (
                  <div key={label} style={{ '--i': i }}><dt>{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
            )}
          </div>
        )}

        {!kosong && (
          <footer className="wr-foot">
            {error && <p role="alert">{error}</p>}
            <div>
              <button type="button" onClick={() => go(at - 1)} disabled={at === 0} className="wr-btn">Sebelumnya</button>
              <button type="button" onClick={share} disabled={sharing} className="wr-btn is-main">
                {sharing ? 'Menyiapkan…' : 'Bagikan gambar'}
              </button>
              <button type="button" onClick={() => go(last ? 0 : at + 1)} className="wr-btn">{last ? 'Ulangi' : 'Lanjut'}</button>
            </div>
          </footer>
        )}
      </div>
    </div>
  )
}

/* Rekap satu perjalanan yang selesai. */
export function RekapPerjalananModal({ open, onClose, trip, txs }) {
  useViewLayer(open, onClose)
  const stable = useMemo(() => ({ trip, txs }), [trip, txs])
  return open ? createPortal(<Cerita onClose={onClose} data={stable} />, document.body) : null
}

export default function AvaraWrappedModal({ open, onClose, ...data }) {
  useViewLayer(open, onClose)
  const { txs, categories, snapshots, wealthNow, groupNow } = data
  const stable = useMemo(() => ({ txs, categories, snapshots, wealthNow, groupNow }),
    [txs, categories, snapshots, wealthNow, groupNow])
  /* Portal: induknya beranimasi (transform), yang akan merusak `position: fixed`. */
  return open ? createPortal(<Cerita onClose={onClose} data={stable} />, document.body) : null
}
