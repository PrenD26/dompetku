/* Pencarian suara, dipakai kolom cari di Dashboard dan panel Cari.

   Memakai Web Speech API (Chrome Android). Tombol mikrofon hanya
   dipasang bila `supported` benar. Hasil ucapan diteruskan ke `onText`; angka
   yang diucapkan ("lima puluh ribu") belum diubah ke 50000. Perekaman dihentikan
   otomatis saat komponen pemakainya dilepas.

   Animasi gelombang: `level` adalah ref berisi 0..1, diperbarui tiap frame selama merekam. Sengaja
   ref, bukan state, supaya tidak merender ulang 60x per detik; `VoiceWave` membacanya langsung.
   Level SENGAJA tidak diukur dari mikrofon (getUserMedia): di sebagian HP Android pengenal suara dan
   aliran mikrofon kedua tidak boleh jalan bersamaan, dan pengenal suara jadi gagal diam-diam (perintah
   tidak direspons). Level dikira dari peristiwa milik pengenal suara itu sendiri: bergerak saat
   terdengar suara ("speechstart"/"soundstart"), turun ke datar saat diam.
   `phase`: 'idle' | 'wait' (menunggu mikrofon siap) | 'listen'. */
import { useEffect, useRef, useState } from 'react'

const getSpeech = () => (typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null)

export function useVoice(onText) {
  const [on, setOn] = useState(false)
  const [phase, setPhase] = useState('idle')
  const rec = useRef(null)
  const level = useRef(0)
  const fx = useRef(null)
  const cb = useRef(onText)
  cb.current = onText

  /* Hentikan loop frame; aman dipanggil berulang. */
  const stopFx = () => {
    const f = fx.current
    fx.current = null
    level.current = 0
    if (f) { f.dead = true; cancelAnimationFrame(f.raf) }
  }

  useEffect(() => () => {
    try { rec.current?.abort() } catch { /* sudah berhenti */ }
    stopFx()
  }, [])

  const startFx = () => {
    const f = { dead: false, raf: 0, talk: false, smooth: 0 }
    fx.current = f
    const tick = (now) => {
      if (f.dead) return
      /* Bicara: naik-turun tak beraturan (dua gelombang berbeda kecepatan). Diam: nol. */
      const target = f.talk ? 0.5 + 0.3 * Math.sin(now / 90) + 0.2 * Math.sin(now / 37) : 0
      /* Naik cepat, turun pelan: gelombang terasa hidup tapi tidak berkedip. */
      f.smooth += (target - f.smooth) * (target > f.smooth ? 0.5 : 0.12)
      level.current = f.smooth
      f.raf = requestAnimationFrame(tick)
    }
    f.raf = requestAnimationFrame(tick)
  }

  const toggle = () => {
    if (rec.current) { try { rec.current.stop() } catch { /* sudah berhenti */ } return }
    const R = getSpeech()
    if (!R) return
    const r = new R()
    r.lang = 'id-ID'
    r.interimResults = false
    r.maxAlternatives = 1
    r.onresult = (e) => {
      const t = String(e.results?.[0]?.[0]?.transcript ?? '').trim().replace(/[.,!?]+$/, '')
      if (t) cb.current(t)
    }
    const done = () => { rec.current = null; stopFx(); setOn(false); setPhase('idle') }
    r.onend = done
    r.onerror = done
    r.onaudiostart = () => setPhase('listen')
    const talk = (v) => () => { if (fx.current) fx.current.talk = v }
    r.onsoundstart = talk(true)
    r.onspeechstart = talk(true)
    r.onspeechend = talk(false)
    r.onsoundend = talk(false)
    rec.current = r
    try { r.start(); setOn(true); setPhase('wait'); startFx() } catch { done() }
  }
  return { supported: !!getSpeech(), on, phase, level, toggle }
}
