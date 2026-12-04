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
   terdengar suara ("speechstart"/"soundstart"), turun ke datar saat diam. Karena peristiwa itu
   datang terlambat, hasil sementara (`interimResults`) ikut dipakai sebagai tanda "sedang bicara",
   dan saat mikrofon siap (`audiostart`) gelombang berkedip sekali sebagai isyarat "silakan bicara".
   Tombol mikrofon bereaksi seketika: menekan saat aktif langsung mematikan (tanpa menunggu pengenal
   suara selesai, hasil yang belum jadi dibuang), menekan saat mati langsung menyalakan.
   `phase`: 'idle' | 'wait' (menunggu mikrofon siap) | 'listen'. */
import { useEffect, useRef, useState } from 'react'

const getSpeech = () => (typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null)

export function useVoice(onText) {
  const [on, setOn] = useState(false)
  const [phase, setPhase] = useState('idle')
  /* Teks yang sedang didengar (hasil sementara), ditampilkan pil suara selagi pengguna bicara. */
  const [text, setText] = useState('')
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
    const f = { dead: false, raf: 0, talk: false, hold: 0, ping: 0, smooth: 0 }
    fx.current = f
    const tick = (now) => {
      if (f.dead) return
      /* Bicara (peristiwa suara ATAU hasil sementara baru masuk): naik-turun tak beraturan. Diam: nol. */
      const talking = f.talk || now < f.hold
      let target = talking ? 0.5 + 0.3 * Math.sin(now / 90) + 0.2 * Math.sin(now / 37) : 0
      /* Isyarat mikrofon siap: kedipan singkat yang meluruh, agar pengguna tahu kapan mulai bicara. */
      if (now < f.ping) target = Math.max(target, 0.55 * ((f.ping - now) / 450) * (0.7 + 0.3 * Math.sin(now / 45)))
      /* Naik cepat, turun pelan: gelombang terasa hidup tapi tidak berkedip. */
      f.smooth += (target - f.smooth) * (target > f.smooth ? 0.6 : 0.12)
      level.current = f.smooth
      f.raf = requestAnimationFrame(tick)
    }
    f.raf = requestAnimationFrame(tick)
  }

  const toggle = () => {
    /* Sedang aktif: matikan SEKARANG. Pengenal dilepas dari semua pendengarnya lebih dulu, jadi
       peristiwa susulannya (onend/onerror/onresult) tidak bisa mengubah keadaan, lalu `abort()`
       menghentikan mikrofon tanpa menunggu hasil. Tampilan langsung kembali ke awal. */
    const cur = rec.current
    if (cur) {
      rec.current = null
      cur.onresult = cur.onend = cur.onerror = cur.onaudiostart = null
      cur.onsoundstart = cur.onspeechstart = cur.onspeechend = cur.onsoundend = null
      try { cur.abort() } catch { /* sudah berhenti */ }
      stopFx(); setOn(false); setPhase('idle'); setText('')
      return
    }
    const R = getSpeech()
    if (!R) return
    const r = new R()
    r.lang = 'id-ID'
    /* Hasil sementara hanya untuk menggerakkan gelombang lebih awal; yang diteruskan tetap hasil akhir. */
    r.interimResults = true
    r.maxAlternatives = 1
    let sent = false
    /* Peristiwa pengenal yang sudah tidak berlaku (sesi lama) diabaikan. */
    const live = (fn) => (e) => { if (rec.current === r) fn(e) }
    const heard = () => { const f = fx.current; if (f) f.hold = performance.now() + 700 }
    r.onresult = live((e) => {
      heard()
      let all = ''
      for (let i = 0; i < (e.results?.length ?? 0); i++) all += e.results[i]?.[0]?.transcript ?? ''
      setText(all.trim())
      let t = ''
      let fin = false
      for (let i = e.resultIndex ?? 0; i < (e.results?.length ?? 0); i++) {
        const res = e.results[i]
        if (res?.isFinal) { fin = true; t += res[0]?.transcript ?? '' }
      }
      t = t.trim().replace(/[.,!?]+$/, '')
      if (fin && t && !sent) { sent = true; cb.current(t) }
    })
    const done = live(() => { rec.current = null; stopFx(); setOn(false); setPhase('idle'); setText('') })
    r.onend = done
    r.onerror = done
    r.onaudiostart = live(() => { setPhase('listen'); const f = fx.current; if (f) f.ping = performance.now() + 450 })
    const talk = (v) => live(() => { const f = fx.current; if (f) { f.talk = v; if (v) heard() } })
    r.onsoundstart = talk(true)
    r.onspeechstart = talk(true)
    r.onspeechend = talk(false)
    r.onsoundend = talk(false)
    rec.current = r
    setOn(true); setPhase('wait'); startFx()
    try { r.start() } catch { done() }
  }
  return { supported: !!getSpeech(), on, phase, text, level, toggle }
}
