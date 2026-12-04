/* Pencarian suara, dipakai kolom cari di Dashboard dan panel Cari.

   Memakai Web Speech API (Chrome Android). Tombol mikrofon hanya
   dipasang bila `supported` benar. Hasil ucapan diteruskan ke `onText`; angka
   yang diucapkan ("lima puluh ribu") belum diubah ke 50000. Perekaman dihentikan
   otomatis saat komponen pemakainya dilepas.

   Animasi gelombang: `level` adalah ref berisi 0..1 (seberapa keras suara saat ini), diperbarui
   tiap frame selama merekam. Sengaja ref, bukan state, supaya tidak merender ulang 60x per detik;
   `VoiceWave` membacanya langsung. Sumbernya:
   1. Meteran asli: aliran mikrofon (getUserMedia) + AnalyserNode.
   2. Cadangan: sebagian HP tidak membolehkan dua pemakai mikrofon sekaligus (pengenal suara dan
      meteran), sehingga meteran diam atau gagal. Bila begitu, level dikira dari peristiwa
      "mulai bicara"/"selesai bicara" milik pengenal suara: bergerak saat bicara, datar saat diam.
   `phase`: 'idle' | 'wait' (menunggu mikrofon siap) | 'listen'. */
import { useEffect, useRef, useState } from 'react'

const getSpeech = () => (typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null)

/* Bila sampai sekian ms meteran tetap persis nol, anggap meteran tidak dapat mikrofon. */
const METER_DEAD_MS = 1500

export function useVoice(onText) {
  const [on, setOn] = useState(false)
  const [phase, setPhase] = useState('idle')
  const rec = useRef(null)
  const level = useRef(0)
  const fx = useRef(null)
  const cb = useRef(onText)
  cb.current = onText

  /* Hentikan meteran dan loop frame; aman dipanggil berulang. */
  const stopFx = () => {
    const f = fx.current
    fx.current = null
    level.current = 0
    if (!f) return
    f.dead = true
    cancelAnimationFrame(f.raf)
    try { f.stream?.getTracks().forEach((t) => t.stop()) } catch { /* sudah berhenti */ }
    try { f.ctx?.close() } catch { /* sudah tertutup */ }
  }

  useEffect(() => () => {
    try { rec.current?.abort() } catch { /* sudah berhenti */ }
    stopFx()
  }, [])

  const startFx = () => {
    const f = { dead: false, raf: 0, talk: false, peak: 0, t0: performance.now(), an: null, buf: null, ctx: null, stream: null, smooth: 0 }
    fx.current = f
    const tick = () => {
      if (f.dead) return
      let target = 0
      let metered = false
      if (f.an) {
        f.an.getByteTimeDomainData(f.buf)
        let sum = 0
        for (let i = 0; i < f.buf.length; i++) { const v = (f.buf[i] - 128) / 128; sum += v * v }
        const rms = Math.sqrt(sum / f.buf.length)
        f.peak = Math.max(f.peak, rms)
        /* Ambang bawah membuang desis latar supaya diam benar-benar datar. */
        target = Math.min(1, Math.max(0, (rms - 0.015) * 7))
        metered = !(performance.now() - f.t0 > METER_DEAD_MS && f.peak < 0.0005)
      }
      if (!metered) target = f.talk ? 0.35 + Math.random() * 0.55 : 0
      /* Naik cepat, turun pelan: gelombang terasa hidup tapi tidak berkedip. */
      f.smooth += (target - f.smooth) * (target > f.smooth ? 0.55 : 0.12)
      level.current = f.smooth
      f.raf = requestAnimationFrame(tick)
    }
    f.raf = requestAnimationFrame(tick)
    /* Meteran dipasang setelah pengenal suara dijalankan (masih dalam gestur ketuk). Gagal = pakai cadangan. */
    const md = typeof navigator === 'undefined' ? null : navigator.mediaDevices
    const AC = typeof window === 'undefined' ? null : window.AudioContext || window.webkitAudioContext
    if (md?.getUserMedia && AC) {
      md.getUserMedia({ audio: true }).then((stream) => {
        if (f.dead) { stream.getTracks().forEach((t) => t.stop()); return }
        const ctx = new AC()
        const an = ctx.createAnalyser()
        an.fftSize = 512
        an.smoothingTimeConstant = 0.4
        ctx.createMediaStreamSource(stream).connect(an)
        f.stream = stream
        f.ctx = ctx
        f.buf = new Uint8Array(an.fftSize)
        f.an = an
      }).catch(() => { /* tanpa meteran: pakai cadangan */ })
    }
    return f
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
    r.onspeechstart = () => { if (fx.current) fx.current.talk = true }
    r.onspeechend = () => { if (fx.current) fx.current.talk = false }
    rec.current = r
    try { r.start(); setOn(true); setPhase('wait'); startFx() } catch { done() }
  }
  return { supported: !!getSpeech(), on, phase, level, toggle }
}
