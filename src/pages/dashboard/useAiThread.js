/* Riwayat percakapan di halaman Avara AI.

   Alur jawaban asisten tetap satu: `voiceAnswer` di Dashboard adalah jawaban TERBARU (dipakai
   pilihan klarifikasi, tombol aksi, dan konteks pertanyaan lanjutan). Hook ini hanya mengumpulkan
   jawaban-jawaban itu menjadi daftar pesan supaya halaman bisa menampilkannya berurutan:

   - `onVoice` dibungkus: ucapan/ketikan dicatat dulu sebagai pertanyaan yang menunggu (`pending`);
   - saat jawaban utuh tiba (bukan kartu "Sebentar…"), pertanyaan dan jawabannya masuk bersama ke
     `msgs`. Ucapan yang berakhir di form/panel (tanpa kartu jawaban) tidak menambah pesan jawaban;
     gelembung pertanyaannya tetap tampil sebagai `pending`;
   - `newChat` mengosongkan semuanya; `stale` memberi tahu halaman bahwa percakapan lama sudah
     terlalu lama didiamkan (angka di jawaban lama bisa sudah berubah). */
import { useEffect, useRef, useState } from 'react'

/* Percakapan yang didiamkan selama ini dimulai ulang saat halaman dibuka lagi. */
export const THREAD_STALE_MS = 30 * 60 * 1000

export function useAiThread({ voiceAnswer, onVoice }) {
  const [msgs, setMsgs] = useState([])
  const [pending, setPending] = useState('')
  const [busy, setBusy] = useState(false)
  const askedRef = useRef('')
  const seen = useRef(null)
  const seq = useRef(0)
  const lastAt = useRef(0)

  useEffect(() => {
    if (!voiceAnswer || voiceAnswer.loading || seen.current === voiceAnswer) return
    seen.current = voiceAnswer
    const q = askedRef.current
    askedRef.current = ''
    setPending('')
    const at = Date.now()
    lastAt.current = at
    setMsgs((prev) => [
      ...prev,
      ...(q ? [{ id: `u${++seq.current}`, role: 'user', text: q, at }] : []),
      { id: `a${++seq.current}`, role: 'ai', answer: voiceAnswer, at },
    ])
  }, [voiceAnswer])

  /* Catat pertanyaan yang sedang menunggu jawaban (ucapan, ketikan, atau pilihan chip). */
  const note = (t) => {
    const q = String(t ?? '').trim()
    askedRef.current = q
    setPending(q)
    lastAt.current = Date.now()
  }

  /* Pengganti `onVoice` untuk dipasang di `onVoiceRef`. */
  const ask = async (t, opts) => {
    if (!opts?.skipRapi) note(t)
    setBusy(true)
    try { return await onVoice(t, opts) } finally { setBusy(false) }
  }

  const newChat = () => {
    askedRef.current = ''
    seen.current = null
    setMsgs([])
    setPending('')
  }
  const stale = () => lastAt.current > 0 && Date.now() - lastAt.current > THREAD_STALE_MS
  const dropPending = () => { askedRef.current = ''; setPending('') }

  return { msgs, pending, busy, ask, note, newChat, stale, dropPending }
}
