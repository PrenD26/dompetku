/* Kartu jawaban asisten suara: satu judul, satu angka besar, satu baris detail.
   Muncul di atas dock setelah pertanyaan dijawab, bukan membuka panel.

   Tombol speaker memakai status yang sama dengan Preferensi ("Suara AI"),
   jadi mematikannya di sini juga mematikannya di sana. Menutup kartu
   menghentikan kalimat yang sedang dibacakan.

   Jawaban `kind: 'cari'` (hasil pencarian suara, lihat `voiceCari`) lebih tinggi: ada ucapan yang
   terdengar, chip filter, jumlah/total, tiga baris hasil, dan tombol aksi. Latar digelapkan dan
   mengetuknya menutup kartu. */

import { useEffect, useState } from 'react'
import Icon from './Icon'
import TxRow from '../transaction/TxRow'
import { setTts, speak, stopSpeak, ttsOn } from '../../lib/view/speak'

const BTN = 'grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted'

export default function VoiceAnswerCard({ answer, onPick, onAction, onOpenTx, onClose, canAgain = false, accName = {}, catName = {}, catIcon = {}, invName = {} }) {
  const [on, setOn] = useState(ttsOn)
  const cari = answer.kind === 'cari'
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
    <>
      {cari && (
        <button type="button" aria-label="Tutup hasil pencarian" tabIndex={-1} onClick={close}
                className="anim-fade fixed inset-0 z-[45] cursor-default bg-black/35" />
      )}
      <div role={cari ? 'dialog' : 'status'} aria-label={cari ? 'Hasil pencarian suara' : undefined}
           aria-live={cari ? undefined : 'polite'}
           className={'fixed inset-x-3 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-[46] mx-auto max-w-md'
             + (cari ? ' max-h-[calc(100dvh-9rem)] overflow-y-auto rounded-3xl' : '')}>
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
          {cari && answer.heard && (
            <p className="m-0 mt-1 text-[13px] text-muted">
              Kamu bilang <span className="font-semibold text-ink">“{answer.heard}”</span>
            </p>
          )}
          {cari && answer.chips?.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {answer.chips.map((c) => (
                <span key={c} className="rounded-full bg-[var(--chip)] px-3 py-1 text-[13px] font-bold text-brand-600">{c}</span>
              ))}
            </div>
          )}
          {answer.caption && <div className="mt-3 text-[12px] text-muted">{answer.caption}</div>}
          {answer.value && <div className="mt-0.5 text-[26px] font-extrabold leading-tight">{answer.value}</div>}
          {answer.detail && <p className="m-0 mt-1 text-[13px] leading-snug text-muted">{answer.detail}</p>}
          {cari && answer.rows?.length > 0 && (
            <div className="mt-3 border-t border-line pt-1">
              {answer.rows.map((t) => (
                <TxRow key={t.id} x={t} accName={accName} catName={catName} catIcon={catIcon} invName={invName}
                       onOpen={(x) => { close(); onOpenTx?.(x) }} />
              ))}
              {answer.more > 0 && <p className="m-0 pt-1 text-[13px] text-muted">+ {answer.more} transaksi lainnya</p>}
            </div>
          )}
          {cari && answer.actions?.length > 0 && (
            <div className="mt-3 flex flex-col gap-2">
              {answer.actions.filter((a) => a.id !== 'again' || canAgain).map((a) => (
                <button key={a.id} type="button" onClick={() => onAction?.(a)}
                        className={'min-h-11 cursor-pointer rounded-full px-4 text-[14px] font-bold '
                          + (a.primary ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')}>
                  {a.label}
                </button>
              ))}
            </div>
          )}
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
    </>
  )
}
