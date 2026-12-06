/* Kartu jawaban asisten suara: satu judul, satu angka besar, satu baris detail.
   Muncul di atas dock setelah pertanyaan dijawab, bukan membuka panel.

   Tombol speaker memakai status yang sama dengan Preferensi ("Suara AI"),
   jadi mematikannya di sini juga mematikannya di sana. Menutup kartu
   menghentikan kalimat yang sedang dibacakan.

   Jawaban `kind: 'cari'` (hasil pencarian suara, lihat `voiceCari`) lebih tinggi: ada ucapan yang
   terdengar, chip filter, jumlah/total, tiga baris hasil, dan tombol aksi. Latar digelapkan dan
   mengetuknya menutup kartu.

   Jawaban biasa kini bisa dilanjutkan: ada saran pertanyaan (chip) dan kolom ketik di bawah
   jawaban. Isinya dikirim lewat `onAsk`, jalur yang sama dengan ucapan, sehingga \"kalau bulan
   lalu\" tetap memakai jawaban yang sedang tampil. Bila `onMic` ada, chip "Tanya dengan suara"
   memulai pil mikrofon tanpa membuang jawaban itu; kartu hanya disembunyikan (`hidden`) selama
   pil tampil, jadi membatalkan pil mengembalikan jawaban lama. Saat mengetik, kartu naik di
   atas keyboard (`--vv-bottom`, lihat `lib/view/viewport.js`). Jawaban `bars` (perbandingan)
   menampilkan dua batang. */

import { useEffect, useState } from 'react'
import Icon from './Icon'
import Logo from './Logo'
import TxRow from '../transaction/TxRow'
import { setTts, speak, stopSpeak, ttsOn } from '../../lib/view/speak'
import { followChips } from '../../lib/chat/voiceAsk'

const BTN = 'grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted'

export default function VoiceAnswerCard({ answer, onPick, onAction, onOpenTx, onAsk, onClose, onMic, hidden = false, canAgain = false, accName = {}, catName = {}, catIcon = {}, invName = {} }) {
  const [on, setOn] = useState(ttsOn)
  const cari = answer.kind === 'cari'
  /* Kolom lanjutan hanya untuk jawaban utuh: bukan hasil cari, bukan klarifikasi (punya pilihan sendiri),
     dan bukan kartu \"Aku mendengarkan\" (tanpa kalimat bacaan). */
  const chat = !cari && !!onAsk && !!answer.speak && !answer.options?.length
  const [text, setText] = useState('')
  const [typing, setTyping] = useState(false)
  const [copied, setCopied] = useState(false)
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

  const ask = (q) => {
    const t = String(q ?? '').trim()
    if (!t) return
    setText('')
    setTyping(false)
    onAsk?.(t)
  }

  const copy = async () => {
    const parts = [answer.title, answer.value, answer.detail].filter(Boolean)
    try { await navigator.clipboard.writeText(parts.join('\n')) } catch { return }
    setCopied(true)
    setTimeout(() => setCopied(false), 1400)
  }

  return (
    <>
      {cari && !hidden && (
        <button type="button" aria-label="Tutup hasil pencarian" tabIndex={-1} onClick={close}
                className="anim-fade fixed inset-0 z-[45] cursor-default bg-black/35" />
      )}
      <div role={cari ? 'dialog' : 'status'} aria-label={cari ? 'Hasil pencarian suara' : undefined}
           aria-live={cari ? undefined : 'polite'}
           className={'fixed inset-x-3 z-[46] mx-auto max-w-md '
             + (typing ? 'bottom-[calc(var(--vv-bottom,0px)+0.75rem)]' : 'bottom-[calc(6rem+env(safe-area-inset-bottom))]')
             + (cari || chat ? ' max-h-[calc(100dvh-9rem)] overflow-y-auto rounded-3xl' : '')
             + (hidden ? ' hidden' : '')}>
        <div className="surface rounded-3xl border border-line bg-white p-4">
          <div className="flex items-center gap-1">
            {chat && <Logo size={24} className="mr-1.5 shrink-0" />}
            <span className="min-w-0 flex-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted">
              {answer.title}
            </span>
            {chat && (
              <button type="button" onClick={copy} aria-label={copied ? 'Jawaban tersalin' : 'Salin jawaban'} className={BTN}>
                <Icon name={copied ? 'check' : 'copy'} size={16} />
              </button>
            )}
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
          {answer.bars?.length > 0 && (
            <div className="mt-3 flex flex-col gap-2" aria-hidden="true">
              {answer.bars.map((b) => {
                const top = Math.max(...answer.bars.map((x) => x.amount), 1)
                return (
                  <div key={b.label}>
                    <div className="flex justify-between text-[12px] text-muted"><span>{b.label}</span><span>{b.text}</span></div>
                    <div className="mt-1 h-2 rounded-full bg-[var(--chip)]">
                      <div className={'h-2 rounded-full bg-brand-500' + (b.strong ? '' : ' opacity-40')}
                           style={{ width: `${Math.max(b.amount > 0 ? 3 : 0, Math.round((b.amount / top) * 100))}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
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
          {chat && (
            <div className="mt-3 border-t border-line pt-3">
              <div className="flex flex-wrap gap-1.5">
                {onMic && (
                  <button type="button" onClick={(e) => onMic(e.currentTarget)}
                          className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-brand-100 px-3.5 text-[13px] font-bold text-brand-600">
                    <Icon name="mic" size={15} />
                    Tanya dengan suara
                  </button>
                )}
                {followChips(answer.follow?.type).map((c) => (
                  <button key={c.label} type="button" onClick={() => ask(c.text)}
                          className="min-h-9 cursor-pointer rounded-full bg-[var(--chip)] px-3.5 text-[13px] font-bold text-brand-600">
                    {c.label}
                  </button>
                ))}
              </div>
              <form className="mt-2.5 flex items-center gap-2 rounded-full bg-[var(--chip)] py-1 pl-4 pr-1"
                    onSubmit={(e) => { e.preventDefault(); ask(text) }}>
                <input value={text} onChange={(e) => setText(e.target.value)}
                       onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}
                       aria-label="Pertanyaan lanjutan untuk Avara AI" placeholder="Tanya lanjutan…"
                       enterKeyHint="send" autoComplete="off"
                       className="min-h-9 min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-muted" />
                <button type="submit" aria-label="Kirim pertanyaan" disabled={!text.trim()}
                        className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-brand-500 text-white disabled:cursor-default disabled:opacity-45">
                  <Icon name="arrow-up" size={18} />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
