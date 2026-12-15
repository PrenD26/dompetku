import { useEffect, useRef, useState } from 'react'
import Icon from '../ui/Icon'
import GuideArt from './GuideArt'
import { useEscape } from '../../lib/util/escape'
import { pillBtn } from '../../lib/view/ui'

/* Tur Guide: layar digelapkan, satu elemen disorot, dan kartu kecil menjelaskannya.
   Langkah dibaca dari lib/view/guide.js. Elemen dicari lewat penyeleksi `target`; menu yang baru
   dibuka butuh waktu tampil, jadi pencarian diulang sampai ±1,2 detik. Tidak ketemu → kartu di
   tengah tanpa sorotan, jadi tur tetap bisa dibaca di layar tanpa Dock (laptop).
   Lapisan ini menutup seluruh layar: ketukan tidak menembus ke aplikasi di bawahnya. */
const PAD = 8
const DIM = 'rgba(8,12,24,.7)'

const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
const findTarget = (sel) => [...document.querySelectorAll(sel)].find(visible) ?? null
const boxOf = (el) => { const r = el.getBoundingClientRect(); return { top: r.top, left: r.left, width: r.width, height: r.height } }

function useTarget(selector, stepKey) {
  const [box, setBox] = useState(null)
  useEffect(() => {
    setBox(null)
    if (!selector) return undefined
    window.scrollTo(0, 0)
    let stop = false
    let tries = 0
    let timer = 0
    const measure = () => {
      const el = findTarget(selector)
      if (el) setBox(boxOf(el))
      return !!el
    }
    const tick = () => {
      if (stop || measure()) return
      tries += 1
      if (tries < 20) timer = window.setTimeout(tick, 60)
    }
    tick()
    const follow = () => { if (!stop) measure() }
    window.addEventListener('resize', follow)
    window.addEventListener('scroll', follow, { passive: true })
    return () => {
      stop = true
      clearTimeout(timer)
      window.removeEventListener('resize', follow)
      window.removeEventListener('scroll', follow)
    }
  }, [selector, stepKey])
  return box
}

export default function GuideTour({ steps, tab, onTab, onDone, onExit }) {
  const [i, setI] = useState(0)
  const step = steps[i]
  const last = i === steps.length - 1
  const box = useTarget(step.target, i)
  const nextRef = useRef(null)
  useEscape(onExit, { active: true, priority: 20 })

  /* Pindahkan menu bila langkah ini butuh menu lain. */
  useEffect(() => {
    if (step.tab && step.tab !== tab) onTab(step.tab)
  }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { nextRef.current?.focus({ preventScroll: true }) }, [i])

  const vw = window.innerWidth
  const vh = window.innerHeight
  const W = Math.min(360, vw - 32)
  let pos = { top: '50%', left: '50%', width: W, transform: 'translate(-50%, -50%)' }
  let caret = null
  if (box) {
    const cx = box.left + box.width / 2
    const left = Math.min(Math.max(16, cx - W / 2), vw - W - 16)
    const below = box.top + box.height / 2 < vh * 0.5
    pos = below
      ? { top: box.top + box.height + PAD + 14, left, width: W }
      : { bottom: vh - box.top + PAD + 14, left, width: W }
    caret = { x: Math.min(Math.max(cx - left, 28), W - 28), below }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Tur panduan Avara" data-no-swipe=""
         className="fixed inset-0 z-[70] touch-none" onClick={(e) => e.stopPropagation()}>
      {box ? (
        <div aria-hidden="true" className="gd-spot pointer-events-none fixed"
             style={{
               top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2,
               borderRadius: Math.min(26, (box.height + PAD * 2) / 2),
               boxShadow: `0 0 0 3px rgba(255,255,255,.55), 0 0 0 9999px ${DIM}`,
             }} />
      ) : <div aria-hidden="true" className="fixed inset-0" style={{ background: DIM }} />}

      <div className="fixed rounded-[26px] border border-line bg-white p-4 pop-shadow" style={pos}>
        {caret && (
          <span aria-hidden="true" className="absolute h-4 w-4 rotate-45 border-line bg-white"
                style={{ left: caret.x - 8, ...(caret.below ? { top: -8, borderTopWidth: 1, borderLeftWidth: 1 } : { bottom: -8, borderBottomWidth: 1, borderRightWidth: 1 }) }} />
        )}
        <div className="relative h-[100px] overflow-hidden rounded-2xl bg-brand-100"><GuideArt key={step.art} name={step.art} /></div>
        <div aria-live="polite">
          <h2 className="m-0 mt-3.5 text-[18px] font-extrabold leading-tight tracking-tight">{step.title}</h2>
          <p className="m-0 mt-1.5 text-[14px] leading-relaxed text-muted">{step.text}</p>
        </div>
        <div className="mt-3.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {steps.map((_, n) => <span key={n} className={'h-2 rounded-full transition-all ' + (n === i ? 'w-5 bg-brand-500' : 'w-2 bg-brand-100')} />)}
          </div>
          <span className="text-[12.5px] text-muted tabular-nums">{i + 1} dari {steps.length}</span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <button type="button" onClick={onExit} className="min-h-11 rounded-full px-3 text-[14px] font-semibold text-muted">Lewati</button>
          <span className="flex-1" />
          {i > 0 && (
            <button type="button" aria-label="Langkah sebelumnya" onClick={() => setI(i - 1)}
                    className="grid h-11 w-11 place-items-center rounded-full bg-[var(--chip)] text-brand-600">
              <Icon name="chevron-left" size={20} />
            </button>
          )}
          <button type="button" ref={nextRef} onClick={() => (last ? onDone() : setI(i + 1))} className={pillBtn + ' !min-h-11 px-6'}>
            {last ? 'Selesai' : 'Lanjut'}
          </button>
        </div>
      </div>
    </div>
  )
}
