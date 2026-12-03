/* Pencarian suara, dipakai kolom cari di Dashboard dan panel Cari.

   Memakai Web Speech API (Chrome Android). Tombol mikrofon hanya
   dipasang bila `supported` benar. Hasil ucapan diteruskan ke `onText`; angka
   yang diucapkan ("lima puluh ribu") belum diubah ke 50000. Perekaman dihentikan
   otomatis saat komponen pemakainya dilepas. */
import { useEffect, useRef, useState } from 'react'

const getSpeech = () => (typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null)

export function useVoice(onText) {
  const [on, setOn] = useState(false)
  const rec = useRef(null)
  const cb = useRef(onText)
  cb.current = onText
  useEffect(() => () => { try { rec.current?.abort() } catch { /* sudah berhenti */ } }, [])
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
    const done = () => { rec.current = null; setOn(false) }
    r.onend = done
    r.onerror = done
    rec.current = r
    try { r.start(); setOn(true) } catch { done() }
  }
  return { supported: !!getSpeech(), on, toggle }
}
