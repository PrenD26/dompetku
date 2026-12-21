/* Pencarian suara, dipakai kolom cari di Dashboard dan panel Cari.

   Memakai Web Speech API (browser). Di APK (Capacitor) WebView tidak punya Web Speech API, jadi
   dipakai pengenal suara bawaan HP lewat plugin `@capacitor-community/speech-recognition`
   (`beginNative` di bawah). Tombol mikrofon hanya dipasang bila `supported` benar. Hasil ucapan diteruskan ke `onText`; angka
   yang diucapkan ("lima puluh ribu") belum diubah ke 50000. Perekaman dihentikan
   otomatis saat komponen pemakainya dilepas.

   `start({ keepAlive: true, auto: false })` dipakai pil AI: saat pengenal suara berhenti
   sendiri karena diam, sesi dimulai ulang (teks yang sudah jadi dipertahankan) supaya pil
   tidak menutup. `auto: false` = mode TAHAN (seperti VN WhatsApp): tidak ada yang diproses sampai
   tombol dilepas (`release(cb)`). `setAuto(true)` = mode KETUK/dengar-terus: ucapan diproses sendiri
   setelah VOICE_SILENCE_MS tanpa suara baru, bukan menunggu hasil akhir pengenal (yang waktunya
   tidak menentu). `toggle()` tetap perilaku lama untuk pencarian.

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
   `phase`: 'idle' | 'wait' (menunggu mikrofon siap) | 'listen'.

   Mesin bawaan HP berbeda dari Web Speech API: hasil akhir datang lewat peristiwa yang sama dengan
   hasil sementara, dan saat diam atau gagal mengenali tidak ada peristiwa error ke JavaScript. Maka
   sesi dianggap selesai bila ada peristiwa "selesai bicara" (ditunggu sebentar untuk hasil akhir),
   atau tidak ada kabar apa pun selama NATIVE_QUIET_MS. Setelah itu alurnya sama dengan Web Speech. */
import { useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { SpeechRecognition } from '@capacitor-community/speech-recognition'
import { fixHear } from './voiceHear'
import { VOICE_FLUSH_MS, VOICE_SILENCE_MS } from './voicePill'
import { playSfx } from './sfx'

const getSpeech = () => (typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null)
const isNative = () => Capacitor.isNativePlatform()
/* Mesin bawaan HP: batas tanpa kabar sebelum sesi dianggap berakhir, dan jeda menunggu hasil akhir
   setelah "selesai bicara". */
const NATIVE_QUIET_MS = 6000
const NATIVE_TAIL_MS = 600
/* Error yang tidak ada gunanya diulang: izin ditolak, mikrofon tak ada, bahasa tak didukung. */
const FATAL = new Set(['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported'])
/* Semua jalur mikrofon lewat sini, jadi salah dengar umum ("copy" → "kopi")
   dikoreksi sekali untuk pil suara, pencarian, dan form Catat. */
const join = (...parts) => fixHear(parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim())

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

  /* Bunyi kecil saat sesi mendengar dibuka dan ditutup. Mengikuti `on` (bukan pengenalnya), jadi mulai
     ulang otomatis saat diam tidak berbunyi lagi. */
  const wasOn = useRef(false)
  useEffect(() => {
    if (on === wasOn.current) return
    wasOn.current = on
    playSfx(on ? 'voice_start' : 'voice_stop')
  }, [on])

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
  /* Pernah ada suara di sesi ini; timer diam (mode ketuk); penerima hasil yang menunggu hasil terakhir
     setelah tombol dilepas (mode tahan) beserta timer batas tunggunya. */
  const spoke = useRef(false)
  const silence = useRef(0)
  const pending = useRef(null)
  const waitT = useRef(0)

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
  const clearTimers = () => {
    clearRestart()
    if (silence.current) clearTimeout(silence.current)
    if (waitT.current) clearTimeout(waitT.current)
    silence.current = 0
    waitT.current = 0
  }
  /* Mode ketuk: proses ucapan bila VOICE_SILENCE_MS tidak ada teks baru. Dipanggil tiap hasil masuk. */
  const armSilence = () => {
    if (silence.current) clearTimeout(silence.current)
    silence.current = 0
    if (!active.current || !auto.current || !latest.current.trim()) return
    silence.current = window.setTimeout(() => {
      silence.current = 0
      if (!active.current || !auto.current) return
      const t = latest.current.trim()
      if (t) cb.current(t)
    }, VOICE_SILENCE_MS)
  }

  useEffect(() => () => {
    clearTimers()
    pending.current = null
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
    clearTimers()
    pending.current = null
    spoke.current = false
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

  /* Ada suara terdengar: tandai sesi berbicara dan tahan gelombang naik sebentar. */
  const heard = () => { spoke.current = true; const f = fx.current; if (f) f.hold = performance.now() + 700 }

  /* Teks baru dari pengenal: `fin` bagian yang sudah final, `itm` yang masih sementara. */
  const gotText = (fin, itm) => {
    heard()
    finalText.current = fin
    interimText.current = itm
    const all = join(base.current, fin, itm)
    latest.current = all
    setText(all)
    /* Mode ketuk: hitung mundur diam dimulai ulang tiap ada teks baru. */
    armSilence()
  }

  /* Sesi pengenal `r` berakhir (selesai, diam, atau error). Dipakai kedua mesin (web dan bawaan HP). */
  const endSession = (r, e) => {
    if (rec.current !== r) return
    rec.current = null
    stopFx()
    if (!active.current) { setOn(false); setPhase('idle'); setText(''); return }
    /* Tombol dilepas dan kita menunggu hasil terakhir: pengenal sudah menutup sesinya, kirim sekarang. */
    if (pending.current) {
      base.current = join(base.current, finalText.current, interimText.current)
      finalText.current = ''; interimText.current = ''
      latest.current = base.current
      flushPending()
      return
    }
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

  /* Satu sesi pengenal suara. Dipanggil ulang oleh `endSession` selama sesi masih hidup. */
  const begin = () => {
    if (isNative()) { beginNative(); return }
    const R = getSpeech()
    if (!R) { stop(false); return }
    const r = new R()
    r.lang = 'id-ID'
    /* Hasil sementara hanya untuk menggerakkan gelombang lebih awal; yang diteruskan tetap hasil akhir. */
    r.interimResults = true
    r.maxAlternatives = 1
    /* Petunjuk untuk browser yang mendukung mode terus-menerus; bila tidak, `endSession` mengulang sesi. */
    r.continuous = true
    finalText.current = ''
    interimText.current = ''
    /* Peristiwa pengenal yang sudah tidak berlaku (sesi lama) diabaikan. */
    const live = (fn) => (e) => { if (rec.current === r) fn(e) }
    const done = (e) => endSession(r, e)

    r.onresult = live((e) => {
      let fin = ''
      let itm = ''
      for (let i = 0; i < (e.results?.length ?? 0); i++) {
        const res = e.results[i]
        const part = res?.[0]?.transcript ?? ''
        if (res?.isFinal) fin += part
        else itm += part
      }
      gotText(fin, itm)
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

  /* Versi APK: pengenal suara bawaan HP (plugin Capacitor). `r` hanya pembungkus supaya sisa kode
     (`rec.current.stop()` / `.abort()`) tidak perlu tahu mesin mana yang dipakai. */
  const beginNative = () => {
    finalText.current = ''
    interimText.current = ''
    const handles = []
    let dead = false
    let ended = false
    let quietT = 0
    let tailT = 0
    const cleanup = () => {
      dead = true
      clearTimeout(quietT); clearTimeout(tailT)
      quietT = 0; tailT = 0
      handles.splice(0).forEach((h) => { Promise.resolve(h).then((x) => x.remove()).catch(() => {}) })
    }
    /* `stop` pada plugin tidak pernah selesai (tanpa balasan), jadi tidak ditunggu. */
    const halt = () => { try { SpeechRecognition.stop().catch(() => {}) } catch { /* sudah berhenti */ } }
    const r = {
      stop: halt,
      abort: () => { cleanup(); halt() },
    }
    const end = (error) => {
      if (dead) return
      cleanup()
      endSession(r, error ? { error } : undefined)
    }
    const live = (fn) => (e) => { if (!dead && rec.current === r) fn(e) }
    const quiet = () => { clearTimeout(quietT); quietT = window.setTimeout(() => end(), NATIVE_QUIET_MS) }
    const tail = () => { clearTimeout(tailT); tailT = window.setTimeout(() => end(), NATIVE_TAIL_MS) }

    handles.push(SpeechRecognition.addListener('partialResults', live((e) => {
      const seg = e?.matches?.[0] ?? ''
      /* Hasil dari mesin ini selalu utuh per sesi, jadi dianggap sementara; `endSession` menyimpannya. */
      if (seg) gotText('', seg)
      if (ended) tail(); else quiet()
    })))
    handles.push(SpeechRecognition.addListener('listeningState', live((e) => {
      const f = fx.current
      if (e?.status === 'started') {
        /* Mulai ada ucapan. */
        ended = false
        if (f) f.talk = true
        heard()
        setPhase('listen')
        quiet()
      } else {
        /* Selesai bicara: hasil akhir menyusul sebentar lagi. */
        ended = true
        if (f) f.talk = false
        tail()
      }
    })))

    rec.current = r
    startFx()
    setPhase('wait')
    ;(async () => {
      try {
        let perm = await SpeechRecognition.checkPermissions()
        if (perm.speechRecognition !== 'granted') perm = await SpeechRecognition.requestPermissions()
        if (dead || rec.current !== r) return
        if (perm.speechRecognition !== 'granted') { end('not-allowed'); return }
        await SpeechRecognition.start({ language: 'id-ID', maxResults: 1, partialResults: true, popup: false })
        if (dead || rec.current !== r) return
        setPhase('listen')
        const f = fx.current
        if (f) f.ping = performance.now() + 450
        quiet()
      } catch {
        /* Layanan suara tidak ada di HP ini atau ditolak: tidak ada gunanya diulang. */
        end('service-not-allowed')
      }
    })()
  }

  /* Mulai sesi baru. `auto:false` + `keepAlive:true` = mode tahan-bicara pil AI. */
  const start = ({ auto: autoSubmit = true, keepAlive = false } = {}) => {
    if (active.current) return
    clearTimers()
    pending.current = null
    spoke.current = false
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

  /* Ambil ucapan terakhir lalu tutup (ketuk gelombang). Kosong = tetap terbuka dan lanjut dengar
     dalam mode ketuk (diproses setelah diam). Bila pengenal sudah berhenti, dinyalakan lagi. */
  const finish = () => {
    if (!active.current) return null
    const t = latest.current.trim()
    if (!t) {
      keep.current = true
      auto.current = true
      if (!rec.current && !restart.current) begin()
      return null
    }
    return stop(true)
  }
  function flushPending() {
    const fn = pending.current
    pending.current = null
    if (waitT.current) clearTimeout(waitT.current)
    waitT.current = 0
    if (fn) fn(finish())
  }

  /* Tombol AI dilepas setelah ditahan (mode tahan, seperti VN WhatsApp): proses semua yang sudah
     diucapkan. Lepas tanpa bicara = tutup, sesuai petunjuk "Lepas untuk kirim" (tidak pindah ke
     mode dengar terus). Bila sudah bicara tapi teksnya belum sampai, minta pengenal menutup sesi
     supaya hasil terakhirnya dikirim, dan tunggu paling lama VOICE_FLUSH_MS. `fn` menerima teks atau null. */
  const release = (fn) => {
    if (!active.current) return
    const heard = !!latest.current.trim()
    if (!heard && (!spoke.current || !rec.current)) { stop(false); fn(null); return }
    if (heard || !rec.current) { fn(finish()); return }
    pending.current = (t) => { if (!t) stop(false); fn(t) }
    try { rec.current.stop() } catch { /* sudah berhenti */ }
    waitT.current = window.setTimeout(() => { waitT.current = 0; flushPending() }, VOICE_FLUSH_MS)
  }

  /* Tutup tanpa memproses (scrim, swipe back, tombol tutup). */
  const cancel = () => { stop(false) }

  /* Tap singkat: lanjutkan sesi yang sudah terbuka dalam mode hasil-akhir-langsung. */
  const setAuto = (v = true) => { auto.current = !!v; if (v) armSilence() }

  const toggle = () => {
    if (active.current) cancel()
    else start({ auto: true, keepAlive: false })
  }

  return { supported: isNative() || !!getSpeech(), on, phase, text, level, toggle, start, finish, release, cancel, setAuto }
}
