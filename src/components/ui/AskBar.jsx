/* Kolom tanya asisten bergaya pil: tanda Avara, kolom ketik, tombol mik, tombol kirim (pesawat kertas).

   Dipakai di dua tempat dengan tampilan yang sama supaya sebelum dan sesudah jawaban terasa satu alur:
   - `VoicePill` (mode ketik) saat tombol AI diketuk sekali: memakai `AskRow` di dalam cangkangnya
     sendiri (cangkang itu yang menggerakkan animasi buka/tutup);
   - `AvaraAiPage` untuk kolom tanya di halaman percakapan: memakai `AskBar` (cangkang + pendar tepi).

   Mik mendikte ke kolom: selama `dictating`, kalimat yang terdengar (`voice.text`)
   tampil di belakang teks yang sudah diketik, dan tombol mik berubah jadi batang suara (ketuk =
   berhenti). Di halaman Avara AI diam sebentar atau mengetuk berhenti langsung mengirim.
   Tombol kirim redup selama kolom kosong. Mengirim saat dikte masih berjalan mengirim
   apa yang tampil di kolom. Mik hanya ada bila `onMic` diberikan (pengenal suara didukung).
   Aturan isi kolom ada di `lib/view/voicePill.js` (`askValue`, `canSend`, `askPlaceholder`). */
import { useEffect, useRef } from 'react'
import Icon from './Icon'
import { LogoMark } from './Logo'
import VoiceBars from './VoiceBars'
import { askPlaceholder, askValue, canSend } from '../../lib/view/voicePill'

export function AskRow({ voice, draft, onDraft, onSend, onMic, onStopMic, dictating = false, follow = false, autoFocus = false }) {
  const input = useRef(null)
  const shown = askValue({ draft, heard: voice?.text, dictating })
  const ok = canSend(shown)

  useEffect(() => {
    if (autoFocus) input.current?.focus({ preventScroll: true })
  }, [autoFocus])

  return (
    <form className="relative flex min-h-14 items-center gap-1.5 rounded-[28px] bg-white py-1.5 pl-[18px] pr-1.5"
          onSubmit={(e) => { e.preventDefault(); if (ok) onSend?.(shown) }}>
      <span className="ai-icon-in mr-1 flex shrink-0 text-brand-600"><LogoMark size={22} /></span>
      <input ref={input} value={shown} onChange={(e) => onDraft?.(e.target.value)} readOnly={dictating}
             aria-label={follow ? 'Pertanyaan lanjutan untuk Avara AI' : 'Tanya atau catat untuk Avara AI'}
             placeholder={askPlaceholder({ dictating, follow })}
             enterKeyHint="send" autoComplete="off" autoCapitalize="none"
             className="min-h-11 min-w-0 flex-1 bg-transparent text-[16px] font-medium text-ink outline-none placeholder:text-muted" />
      {onMic && (dictating ? (
        <button type="button" onClick={onStopMic} aria-label="Berhenti merekam"
                className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-brand-500">
          <VoiceBars voice={voice} scale={0.7} color="#fff" />
        </button>
      ) : (
        <button type="button" onClick={onMic} aria-label="Isi kolom dengan suara"
                className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--chip)] text-brand-600">
          <Icon name="mic" size={22} />
        </button>
      ))}
      <button type="submit" disabled={!ok} aria-label="Kirim"
              className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-brand-500 text-white disabled:cursor-default disabled:opacity-40">
        <Icon name="send" size={22} />
      </button>
    </form>
  )
}

export default function AskBar(props) {
  return (
    <div className="voice-pill is-live relative block w-full rounded-[28px]">
      <span aria-hidden="true" className="voice-pill-glow" />
      <AskRow {...props} />
    </div>
  )
}
