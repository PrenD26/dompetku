/* Pil asisten suara bergaya One UI: melayang di dasar layar HP dan menutupi menu bawah selama
   mikrofon aktif (dipasang Dashboard saat `voice.on`, ditahan sebentar saat menutup agar animasi
   susutnya selesai).

   - Pil solid (bukan kaca): memakai `bg-white` yang sudah ikut mode terang/gelap, tepi bercahaya
     gradasi warna aksen sejak pil muncul.
   - Di kanan hanya tiga batang bulat menggantikan ikon mikrofon. Tingginya mengikuti `voice.level`
     (ref 0..1 dari useVoice), digambar langsung ke DOM lewat requestAnimationFrame, tanpa state.
   - Teks yang sedang didengar menggantikan "Mendengarkan…" di dalam pil; kalimat panjang melipat
     ke bawah dan pilnya memanjang ke atas (dasar pil tetap). Hanya area gelombang yang bisa diketuk:
     ketuk = proses ucapan lalu tutup. Diam tidak menutup pil; scrim/swipe back menutup tanpa proses.
   - Buka: lingkaran tombol AI menyebar ke kiri dan turun sampai seluruh pil terlihat (320 ms,
     melambat di akhir); tulisan memudar masuk di tengah gerak dan batang suara naik berurutan.
     Tutup: lingkaran menyusut kembali ke tombol AI (220 ms), lalu tombolnya memantul kecil.
   Latar gelap + kunci scroll + ketuk-di-luar-menutup dipasang Dashboard (bersama entri riwayat `ai`,
   jadi swipe back juga menutup pil); pil ini hanya menggambar dirinya. Gaya (`.voice-pill*`) ada di index.css. */
import { useEffect, useLayoutEffect, useRef } from 'react'
import Icon from './Icon'
import { pillMorph, pillState, PILL_CLOSE_MS, PILL_OPEN_MS } from '../../lib/view/voicePill'

const MIN = 8
const MAX = [20, 28, 22]

export default function VoicePill({ voice, origin = null, closing = false, onFinish = voice.finish }) {
  const bars = useRef([])
  const shell = useRef(null)
  const animRef = useRef(null)
  const vr = useRef(voice)
  vr.current = voice
  const st = pillState(voice)

  /* Lingkaran clip dari tombol AI ke seluruh pil (dan sebaliknya saat menutup). Diukur
     di layout effect supaya frame pertama sudah terpotong: tanpa `backwards`, pil sempat
     tampil penuh satu frame sebelum animasi mulai. */
  useLayoutEffect(() => {
    const el = shell.current
    if (!el) return undefined
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    const m = pillMorph(origin, el.getBoundingClientRect())
    if (!m) return undefined
    const full = `circle(${m.r1}px at ${m.ox}px ${m.oy}px)`
    const small = `circle(${m.r0}px at ${m.ox}px ${m.oy}px)`
    /* Ditutup di tengah gerak buka (mis. ketuk pil segera): mulai dari bentuk yang sedang
       tampil, bukan melompat ke pil penuh lalu menyusut. */
    const prev = animRef.current
    const mid = closing && prev?.playState === 'running' ? getComputedStyle(el).clipPath : null
    prev?.cancel()
    const from = closing ? (mid && mid !== 'none' ? mid : full) : small
    const anim = el.animate(
      closing ? [{ clipPath: from }, { clipPath: small }] : [{ clipPath: small }, { clipPath: full }],
      {
        duration: closing ? PILL_CLOSE_MS : PILL_OPEN_MS,
        easing: closing ? 'cubic-bezier(.4,0,.2,1)' : 'cubic-bezier(.2,.8,.2,1)',
        fill: closing ? 'forwards' : 'backwards',
      },
    )
    animRef.current = anim
    return undefined
  }, [closing, origin])

  useEffect(() => () => { animRef.current?.cancel() }, [])

  /* Kelas `is-opening` dipasang sejak pil muncul: teks memudar masuk di tengah gerak dan
     tiga batang naik berurutan lewat animasi CSS sekali jalan. Setelah selesai, tinggi batang
     kembali diatur requestAnimationFrame. */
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
      <div ref={shell}
           className="voice-pill pointer-events-auto relative block min-h-14 w-full rounded-[28px] is-live is-opening">
        <span aria-hidden="true" className="voice-pill-glow" />
        <span className="relative flex min-h-14 items-center gap-3 rounded-[28px] bg-white py-1.5 pl-5 pr-1.5">
          <span className="flex shrink-0 text-brand-600"><Icon name="ai" size={20} /></span>
          <span role="status" aria-live="polite"
                className="voice-pill-label min-w-0 flex-1 break-words text-left text-[15px] font-bold leading-snug text-ink">{st.label}</span>
          <button type="button" onClick={onFinish} aria-label="Selesai mendengarkan dan proses ucapan"
                  className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full">
            <span aria-hidden="true" className="flex h-7 items-center gap-1">
              {MAX.map((_, i) => (
                <i key={i} ref={(el) => { bars.current[i] = el }} className="voice-bar block w-[5px] shrink-0 rounded-full" style={{ height: MIN + 'px' }} />
              ))}
            </span>
          </button>
        </span>
      </div>
    </div>
  )
}
