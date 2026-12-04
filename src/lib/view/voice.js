/* Pencarian suara, dipakai kolom cari di Dashboard dan panel Cari.

   Memakai Web Speech API (Chrome Android). Tombol mikrofon hanya
   dipasang bila `supported` benar. Hasil ucapan diteruskan ke `onText`; angka
   yang diucapkan ("lima puluh ribu") belum diubah ke 50000. Perekaman dihentikan
   otomatis saat komponen pemakainya dilepas.

   `start({ keepAlive: true, auto: false })` dipakai pil AI: saat pengenal suara berhenti
   sendiri karena diam, sesi dimulai ulang (teks yang sudah jadi dipertahankan) supaya pil
   tidak menutup. `auto: false` menahan hasil akhir agar tidak langsung diproses; pemanggil
   memakai `finish()` saat tombol AI dilepas. `toggle()` tetap perilaku lama untuk pencarian.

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
/* Error yang tidak ada gunanya diulang: izin ditolak, mikrofon tak ada, bahasa tak didukung. */
const FATAL = new Set(['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported'])
const join = (...parts) => parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()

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

  /* Sesi: `active` tetap true walau pengenal suara sedang istirahat; `keep` membuat sesi
     dimulai ulang saat diam; `auto` menentukan hasil akhir langsung diproses atau ditahan. */
  const active = useRef(false)
  const keep = useRef(false)
  const auto = useRef(true)
  const base = useRef('')
  const finalText = useRef('')
  const interimText = useRef('')
  const latest = useRef('')
  const restart = useRef(0)

  /* Hentikan loop frame; aman dipanggil berulang. */
  const stopFx = () => {
    const f = fx.current
    fx.current = null
    level.current = 0
    if (f) { f.dead = true; cancelAnimationFrame(f.raf) }
  }
  const clearRestart = () => {
    if (restart.current) clearTimeout(restart.current)
    restart.current = 0
  }

  useEffect(() => () => {
    clearRestart()
    active.current = false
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

  /* Hentikan sesi sekarang. `submit` mengembalikan teks terakhir (tanpa memanggil onText). */
  const stop = (submit = false) => {
    clearRestart()
    const t = latest.current.trim()
    const cur = rec.current
    active.current = false
    keep.current = false
    rec.current = null
    if (cur) {
      cur.onresult = cur.onend = cur.onerror = cur.onaudiostart = null
      cur.onsoundstart = cur.onspeechstart = cur.onspeechend = cur.onsoundend = null
      try { cur.abort() } catch { /* sudah berhenti */ }
    }
    stopFx()
    setOn(false); setPhase('idle'); setText('')
    base.current = ''; finalText.current = ''; interimText.current = ''; latest.current = ''
    return submit && t ? t : null
  }

  /* Satu sesi pengenal suara. Dipanggil ulang oleh `done` selama sesi masih hidup. */
  const begin = () => {
    const R = getSpeech()
    if (!R) { stop(false); return }
    const r = new R()
    r.lang = 'id-ID'
    /* Hasil sementara hanya untuk menggerakkan gelombang lebih awal; yang diteruskan tetap hasil akhir. */
    r.interimResults = true
    r.maxAlternatives = 1
    /* Petunjuk untuk browser yang mendukung mode terus-menerus; bila tidak, `done` mengulang sesi. */
    r.continuous = true
    finalText.current = ''
    interimText.current = ''
    let submitted = false
    /* Peristiwa pengenal yang sudah tidak berlaku (sesi lama) diabaikan. */
    const live = (fn) => (e) => { if (rec.current === r) fn(e) }
    const heard = () => { const f = fx.current; if (f) f.hold = performance.now() + 700 }

    const done = (e) => {
      if (rec.current !== r) return
      rec.current = null
      stopFx()
      if (!active.current) { setOn(false); setPhase('idle'); setText(''); return }
      /* Diam / sesi habis: jangan tutup pil. Simpan teks yang sudah jadi lalu mulai lagi. */
      if (keep.current && !FATAL.has(e?.error)) {
        base.current = join(base.current, finalText.current, interimText.current)
        finalText.current = ''
        interimText.current = ''
        latest.current = base.current
        setText(base.current)
        setPhase('wait')
        clearRestart()
        restart.current = window.setTimeout(() => {
          restart.current = 0
          if (active.current && !rec.current) begin()
        }, 80)
        return
      }
      stop(false)
    }

    r.onresult = live((e) => {
      heard()
      let fin = ''
      let itm = ''
      for (let i = 0; i < (e.results?.length ?? 0); i++) {
        const res = e.results[i]
        const part = res?.[0]?.transcript ?? ''
        if (res?.isFinal) fin += part
        else itm += part
      }
      finalText.current = fin
      interimText.current = itm
      const all = join(base.current, fin, itm)
      latest.current = all
      setText(all)
      const clean = fin.trim().replace(/[.,!?]+$/, '')
      if (clean && !submitted && auto.current) {
        submitted = true
        cb.current(all)
      }
    })
    r.onend = live(() => done())
    r.onerror = live((e) => done(e))
    r.onaudiostart = live(() => { setPhase('listen'); const f = fx.current; if (f) f.ping = performance.now() + 450 })
    const talk = (v) => live(() => { const f = fx.current; if (f) { f.talk = v; if (v) heard() } })
    r.onsoundstart = talk(true)
    r.onspeechstart = talk(true)
    r.onspeechend = talk(false)
    r.onsoundend = talk(false)
    rec.current = r
    startFx()
    setPhase('wait')
    try { r.start() } catch { done() }
  }

  /* Mulai sesi baru. `auto:false` + `keepAlive:true` = mode tahan-bicara pil AI. */
  const start = ({ auto: autoSubmit = true, keepAlive = false } = {}) => {
    if (active.current) return
    clearRestart()
    active.current = true
    auto.current = autoSubmit
    keep.current = keepAlive
    base.current = ''
    finalText.current = ''
    interimText.current = ''
    latest.current = ''
    setText(''); setOn(true); setPhase('wait')
    begin()
  }

  /* Mode tahan: lepas tombol = ambil ucapan terakhir lalu tutup. Kosong = tetap terbuka
     dan lanjut dengar; hasil akhir berikutnya langsung diproses. */
  const finish = () => {
    if (!active.current) return null
    const t = latest.current.trim()
    if (!t) { keep.current = true; auto.current = true; return null }
    return stop(true)
  }

  /* Tutup tanpa memproses (scrim, swipe back, tombol tutup). */
  const cancel = () => { stop(false) }

  /* Tap singkat: lanjutkan sesi yang sudah terbuka dalam mode hasil-akhir-langsung. */
  const setAuto = (v = true) => { auto.current = !!v }

  const toggle = () => {
    if (active.current) cancel()
    else start({ auto: true, keepAlive: false })
  }

  return { supported: !!getSpeech(), on, phase, text, level, toggle, start, finish, cancel, setAuto }
}
