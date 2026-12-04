/* Pil asisten suara bergaya One UI: melayang di dasar layar HP dan menutupi menu bawah selama
   mikrofon aktif (dipasang di Dashboard saat `voice.on`).

   - Pil solid (bukan kaca): memakai `bg-white` yang sudah ikut mode terang/gelap, tepi bercahaya
     gradasi warna aksen sejak pil muncul.
   - Di kanan hanya tiga batang bulat menggantikan ikon mikrofon. Tingginya mengikuti `voice.level`
     (ref 0..1 dari useVoice), digambar langsung ke DOM lewat requestAnimationFrame, tanpa state.
   - Teks yang sedang didengar menggantikan "Mendengarkan…" di dalam pil; kalimat panjang melipat
     ke bawah dan pilnya memanjang ke atas (dasar pil tetap). Ketuk pil untuk berhenti.
   Latar gelap + kunci scroll + ketuk-di-luar-menutup dipasang Dashboard (bersama entri riwayat `ai`,
   jadi swipe back juga menutup pil); pil ini hanya menggambar dirinya. Gaya (`.voice-pill*`) ada di index.css. */
import { useEffect, useRef } from 'react'
import Icon from './Icon'
import { pillState } from '../../lib/view/voicePill'

const MIN = 8
const MAX = [20, 28, 22]

export default function VoicePill({ voice }) {
  const bars = useRef([])
  const vr = useRef(voice)
  vr.current = voice
  const st = pillState(voice)

  useEffect(() => {
    let raf = 0
    const t0 = performance.now()
    const frame = (now) => {
      const t = (now - t0) / 1000
      const lv = vr.current.level.current
      /* Menunggu mikrofon siap: batang bergerak sangat pelan supaya tidak tampak membeku. */
      const amp = Math.max(Math.pow(lv, 0.8), vr.current.phase === 'wait' ? 0.1 : 0)
      bars.current.forEach((b, i) => {
        if (!b) return
        const w = 0.5 + 0.5 * Math.sin(t * (7 + i * 2.3) + i * 1.7)
        b.style.height = (MIN + (MAX[i] - MIN) * (0.3 + 0.7 * w) * amp).toFixed(1) + 'px'
      })
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div className="voice-pill-dock pointer-events-none fixed inset-x-0 bottom-0 z-[48] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-4 lg:hidden">
      <button type="button" onClick={voice.toggle} aria-label="Berhenti mendengarkan"
              className={'voice-pill pointer-events-auto relative block min-h-14 w-full cursor-pointer rounded-[28px] is-live'}>
        <span aria-hidden="true" className="voice-pill-glow" />
        <span className="relative flex min-h-14 items-center gap-3 rounded-[28px] bg-white px-5 py-3">
          <span className="flex shrink-0 text-brand-600"><Icon name="ai" size={20} /></span>
          <span role="status" aria-live="polite"
                className="min-w-0 flex-1 break-words text-left text-[15px] font-bold leading-snug text-ink">{st.label}</span>
          <span aria-hidden="true" className="flex h-7 items-center gap-1">
            {MAX.map((_, i) => (
              <i key={i} ref={(el) => { bars.current[i] = el }} className="voice-bar block w-[5px] shrink-0 rounded-full" style={{ height: MIN + 'px' }} />
            ))}
          </span>
        </span>
      </button>
    </div>
  )
}
