/* Pil asisten AI bergaya One UI: melayang di dasar layar HP dan menutupi menu bawah (dipasang
   Dashboard, ditahan sebentar saat menutup agar animasi susutnya selesai). Dua mode, satu cangkang:

   - Mode tahan (`typing` salah): dibuka dengan menahan tombol AI, mikrofon langsung menyala dan
     lepas = ucapan diproses. Lepas tanpa bicara = pil tertutup. Isi: bintang AI, teks yang sedang
     didengar ("Mendengarkan…" sebelum ada suara), tiga batang suara di kanan (bukan tombol selama
     jari masih menahan), dan petunjuk kecil "Lepas untuk kirim" di atas pil. Bila jari sudah terangkat
     lewat "Dengarkan lagi" dari kartu hasil cari (`holding` salah), pil tetap mendengarkan, petunjuknya
     hilang, dan batang suara menjadi tombol "Selesai bicara" (`onFinish`). Kalimat panjang melipat ke
     bawah dan pilnya memanjang ke atas (dasar pil tetap). Diam tidak menutup pil; scrim/swipe back
     menutup tanpa proses.
   - Mode ketik (`typing` benar): dibuka dengan mengetuk tombol AI sekali. Isinya kolom ketik dengan
     tombol mik (dikte ke kolom) dan tombol kirim (`AskRow`), plus dua contoh pertanyaan di atas pil
     selama kolom kosong. Pil naik di atas keyboard (`--vv-bottom`, lihat `lib/view/viewport.js`).
     Semua isi kolom dan aksinya dikelola Dashboard lewat prop `ask`:
     { draft, onDraft, onSend, onMic, onStopMic, dictating, onExample }.

   - Pil solid (bukan kaca): memakai `bg-white` yang sudah ikut mode terang/gelap, tepi bercahaya
     gradasi warna aksen sejak pil muncul.
   - Buka: lingkaran tombol AI menyebar ke kiri dan turun sampai seluruh pil terlihat (320 ms,
     melambat di akhir); tulisan memudar masuk di tengah gerak dan batang suara naik berurutan.
     Tutup: lingkaran menyusut kembali ke tombol AI (220 ms), lalu tombolnya memantul kecil.
   Latar gelap + kunci scroll + ketuk-di-luar-menutup dipasang Dashboard (bersama entri riwayat `ai`,
   jadi swipe back juga menutup pil); pil ini hanya menggambar dirinya. Gaya (`.voice-pill*`) ada di index.css. */
import { useEffect, useLayoutEffect, useRef } from 'react'
import { LogoMark } from './Logo'
import VoiceBars from './VoiceBars'
import { AskRow } from './AskBar'
import { gerakMs } from '../../lib/view/gerak'
import { askValue, ASK_EXAMPLES, canSend, pillMorph, pillState, PILL_CLOSE_MS, PILL_OPEN_MS } from '../../lib/view/voicePill'
import { reduced } from '../../lib/view/smooth'

export default function VoicePill({ voice, origin = null, closing = false, typing = false, holding = true, onFinish, ask = null }) {
  const shell = useRef(null)
  const animRef = useRef(null)
  const st = pillState(voice)

  /* Buka/tutup pil. Mode ketik: lingkaran clip-path dari tombol AI. Mode tahan:
     pil mengembang dan memantul sedikit dari titik tombol AI lewat transform-origin,
     bukan lingkaran clip-path seperti panel profil; ringan di APK dan tidak mengunci
     bentuk pil selama animasi. Diukur di layout effect supaya frame pertama sudah pas. */
  useLayoutEffect(() => {
    const el = shell.current
    if (!el) return undefined
    if (reduced()) return undefined
    const m = pillMorph(origin, el.getBoundingClientRect())
    if (!m) return undefined
    const prev = animRef.current
    const running = prev?.playState === 'running'
    const cs = closing && running ? getComputedStyle(el) : null
    prev?.cancel()
    animRef.current = null
    const duration = gerakMs(closing ? PILL_CLOSE_MS : PILL_OPEN_MS)
    if (typing) {
      const full = `circle(${m.r1}px at ${m.ox}px ${m.oy}px)`
      const small = `circle(${m.r0}px at ${m.ox}px ${m.oy}px)`
      const mid = cs?.clipPath
      const from = closing ? (mid && mid !== 'none' ? mid : full) : small
      animRef.current = el.animate(
        closing ? [{ clipPath: from }, { clipPath: small }] : [{ clipPath: small }, { clipPath: full }],
        {
          duration,
          easing: closing ? 'cubic-bezier(.4,0,.2,1)' : 'cubic-bezier(.2,.8,.2,1)',
          fill: closing ? 'forwards' : 'backwards',
        },
      )
      return undefined
    }
    /* Mode tahan: pil muncul dari arah tombol AI lalu memantul kecil ke bentuk akhir. */
    el.style.transformOrigin = `${m.ox}px ${m.oy}px`
    const rest = { opacity: 1, transform: 'translateY(0) scale(1)' }
    const out = { opacity: 0, transform: 'translateY(16px) scale(.78)' }
    const frames = closing
      ? [rest, out]
      : [
          { opacity: 0, transform: 'translateY(22px) scale(.72)' },
          { opacity: 1, transform: 'translateY(-2px) scale(1.025)', offset: 0.68 },
          rest,
        ]
    const op = cs ? parseFloat(cs.opacity) : NaN
    const from = closing && cs && (cs.transform !== 'none' || op !== 1)
      ? { opacity: Number.isFinite(op) ? op : 1, transform: cs.transform === 'none' ? rest.transform : cs.transform }
      : null
    animRef.current = el.animate(from ? [from, out] : frames, {
      duration,
      easing: closing ? 'cubic-bezier(.4,0,.2,1)' : 'cubic-bezier(.2,.85,.3,1.05)',
      fill: closing ? 'forwards' : 'backwards',
    })
    return undefined
  }, [closing, origin, typing])

  useEffect(() => () => { animRef.current?.cancel() }, [])

  const empty = typing && ask && !canSend(askValue({ draft: ask.draft, heard: voice.text, dictating: ask.dictating }))

  return (
    <div className="voice-pill-dock pointer-events-none fixed inset-x-0 z-[48] flex flex-col gap-2.5 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-4 lg:inset-x-auto lg:right-5 lg:w-[480px] lg:px-0 lg:pb-7"
         style={{ bottom: typing ? 'var(--vv-bottom, 0px)' : 0 }}>
      {!typing && holding && !closing && (
        <div className="anim-fade pointer-events-none self-center rounded-full border border-line bg-[var(--field)] px-3.5 py-1.5 text-[12px] font-semibold text-ink">
          Lepas untuk kirim
        </div>
      )}
      {typing && empty && !closing && (
        <div className="anim-fade pointer-events-auto flex gap-2 overflow-x-auto px-0.5 py-0.5 [scrollbar-width:none]">
          {ASK_EXAMPLES.map((c) => (
            <button key={c.label} type="button" onClick={() => ask.onExample?.(c.text)}
                    className="min-h-10 shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-line bg-white px-4 text-[13px] font-bold text-brand-600">
              {c.label}
            </button>
          ))}
        </div>
      )}
      <div ref={shell}
           className="voice-pill pointer-events-auto relative block min-h-14 w-full rounded-[28px] is-live is-opening">
        <span aria-hidden="true" className="voice-pill-glow" />
        {typing && ask ? (
          <AskRow voice={voice} autoFocus {...ask} />
        ) : (
          <span className="relative flex min-h-14 items-center gap-3 rounded-[28px] bg-white py-1.5 pl-5 pr-1.5">
            <span className="ai-icon-in flex shrink-0 text-brand-600"><LogoMark size={22} /></span>
            <span role="status" aria-live="polite"
                  className="voice-pill-label min-w-0 flex-1 break-words text-left text-[15px] font-bold leading-snug text-ink">{st.label}</span>
            {holding || !onFinish ? (
              <span className="grid h-11 w-11 shrink-0 place-items-center">
                <VoiceBars voice={voice} />
              </span>
            ) : (
              <button type="button" onClick={onFinish} aria-label="Selesai bicara"
                      className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full">
                <VoiceBars voice={voice} />
              </button>
            )}
          </span>
        )}
      </div>
    </div>
  )
}
