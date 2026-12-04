/* Kartu jawaban asisten suara: satu judul, satu angka besar, satu baris detail.
   Muncul di atas dock setelah pertanyaan dijawab, bukan membuka panel.

   Tombol speaker memakai status yang sama dengan Preferensi ("Suara jawaban"),
   jadi mematikannya di sini juga mematikannya di sana. Menutup kartu
   menghentikan kalimat yang sedang dibacakan. */

import { useEffect, useState } from 'react'
import Icon from './Icon'
import { setTts, speak, stopSpeak, ttsOn } from '../../lib/view/speak'

const BTN = 'grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted'

export default function VoiceAnswerCard({ answer, onPick, onClose }) {
  const [on, setOn] = useState(ttsOn)
  /* Dibacakan setelah kartu tampil (bukan di event mikrofon) supaya kalimatnya
     selalu ikut kartu yang sedang terlihat, dan berhenti saat kartu diganti
     atau ditutup. */
  useEffect(() => {
    speak(answer.speak)
    return stopSpeak
  }, [answer])

  const toggle = () => {
    const next = !on
    setOn(next)
    setTts(next)
    if (next) speak(answer.speak)
  }

  const close = () => { stopSpeak(); onClose?.() }

  return (
    <div role="status" aria-live="polite"
         className="fixed inset-x-3 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-[46] mx-auto max-w-md">
      <div className="surface rounded-3xl border border-line bg-white p-4">
        <div className="flex items-start gap-1">
          <span className="min-w-0 flex-1 pt-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted">
            {answer.title}
          </span>
          <button type="button" onClick={toggle} aria-pressed={on}
                  aria-label={on ? 'Matikan suara jawaban' : 'Nyalakan suara jawaban'}
                  className={BTN + (on ? '' : ' opacity-45')}>
            <Icon name="headphones" size={16} />
          </button>
          <button type="button" onClick={close} aria-label="Tutup jawaban" className={BTN}>
            <Icon name="x" size={14} />
          </button>
        </div>
        {answer.value && <div className="mt-0.5 text-[26px] font-extrabold leading-tight">{answer.value}</div>}
        {answer.detail && <p className="m-0 mt-1 text-[13px] leading-snug text-muted">{answer.detail}</p>}
        {answer.options?.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {answer.options.map((o) => (
              <button key={o.id} type="button" onClick={() => onPick?.(o)}
                      className="min-h-9 cursor-pointer rounded-full bg-[var(--chip)] px-3.5 text-[13px] font-bold text-brand-600">
                {o.label}
              </button>
            ))}
            {answer.prefill && (
              <button type="button" onClick={() => onPick?.(null)}
                      className="min-h-9 cursor-pointer rounded-full px-3.5 text-[13px] font-semibold text-muted">
                Tetap catat
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
