/* Kartu jawaban asisten: satu judul, satu angka besar, satu baris detail.
   Muncul setelah pertanyaan dijawab, bukan membuka panel.

   Latar: halaman di belakang digelapkan dan sedikit dikaburkan (`.ask-scrim`), dan kartu naik satu
   tingkat dari permukaan halaman (`.ask-card`: lebih terang, bergaris tepi, bertepi atas
   bercahaya). Dulu kartu berwarna sama dengan kartu di belakangnya tanpa latar gelap, jadi
   keduanya menyatu. Mengetuk latar menutup kartu.

   Tombol speaker memakai status yang sama dengan Avara AI ("Suara AI"),
   jadi mematikannya di sini juga mematikannya di sana. Menutup kartu
   menghentikan kalimat yang sedang dibacakan.

   Jawaban `kind: 'cari'` (hasil pencarian suara, lihat `voiceCari`) lebih tinggi: ada ucapan yang
   terdengar, chip filter, jumlah/total, tiga baris hasil, dan tombol aksi.

   Jawaban biasa bisa dilanjutkan, dan tumpukannya terdiri dari tiga lapis dari atas ke bawah: kartu
   jawaban, saran pertanyaan (chip), lalu kolom tanya lanjutan yang sama dengan pil ketik (`AskBar`,
   dengan tombol mik dan kirim). Isi kolom (`text`) dan dikte dikelola Dashboard (`onText`, `onMic`,
   `onStopMic`, `dictating`, `voice`) supaya satu draf dipakai bersama pil ketik. Isinya dikirim lewat
   `onAsk`, jalur yang sama dengan ucapan, sehingga \"kalau bulan lalu\" tetap memakai jawaban yang
   sedang tampil. Kartu hanya disembunyikan (`hidden`) selama pil tahan tampil, jadi membatalkan pil
   mengembalikan jawaban lama. Tumpukan naik di atas keyboard (`--vv-bottom`, lihat
   `lib/view/viewport.js`). Jawaban `bars` (perbandingan) menampilkan dua batang.

   Kartu jawaban (bukan hasil cari) berbingkai tepi bercahaya gradasi yang memudar masuk dan mengalir
   pelan, sama dengan pil AI. */

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from './Icon'
import Logo from './Logo'
import AskBar from './AskBar'
import { AvaraAdegan } from '../settings/Ilustrasi'
import TxRow from '../transaction/TxRow'
import { setTts, speak, stopSpeak, ttsOn } from '../../lib/view/speak'
import { followChips } from '../../lib/chat/voiceAsk'
import { lockScroll, unlockScroll } from '../../lib/view/scrolllock'
import { reduced } from '../../lib/view/smooth'
import { gerakMs } from '../../lib/view/gerak'

const LEAVE_MS = gerakMs(220) // samakan dengan `.ask-out` di index.css
const BTN = 'grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted'

export default function VoiceAnswerCard({ answer, onPick, onAction, onOpenTx, onAsk, onClose, onMic, onStopMic, voice, text = '', onText, dictating = false, hidden = false, canAgain = false, accName = {}, catName = {}, catIcon = {}, invName = {} }) {
  const [on, setOn] = useState(ttsOn)
  const cari = answer.kind === 'cari'
  /* Kolom lanjutan hanya untuk jawaban utuh: bukan hasil cari, bukan klarifikasi (punya pilihan sendiri),
     dan bukan kartu \"Aku mendengarkan\" (tanpa kalimat bacaan). */
  const chat = !cari && !!onAsk && !!answer.speak && !answer.options?.length
  const [copied, setCopied] = useState(false)
  /* Halaman di belakang dikunci selama kartu tampil, sama seperti menu tahan tombol +.
     `touch-none` di latar saja tidak menahan geseran yang mulai di atas kartu. */
  useLayoutEffect(() => {
    if (hidden) return
    lockScroll()
    return unlockScroll
  }, [hidden])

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

  /* Tutup dengan gerak: kartu turun dan latar memudar dulu, baru dilepas. Jawaban baru yang datang
     di tengah gerak membatalkan penutupan. */
  const [leaving, setLeaving] = useState(false)
  const leaveTimer = useRef(null)
  useEffect(() => () => { clearTimeout(leaveTimer.current); leaveTimer.current = null; setLeaving(false) }, [answer])
  const closeNow = () => { stopSpeak(); onClose?.() }
  const close = () => {
    if (leaveTimer.current) return
    if (reduced()) { closeNow(); return }
    stopSpeak()
    setLeaving(true)
    leaveTimer.current = setTimeout(closeNow, LEAVE_MS)
  }
  const out = leaving ? ' ask-out pointer-events-none' : ''

  const ask = (q) => {
    const t = String(q ?? '').trim()
    if (!t) return
    onAsk?.(t)
  }

  const copy = async () => {
    const parts = [answer.title, answer.value, answer.detail].filter(Boolean)
    try { await navigator.clipboard.writeText(parts.join('\n')) } catch { return }
    setCopied(true)
    setTimeout(() => setCopied(false), 1400)
  }

  /* Adegan dipilih dari bentuk jawaban. "pikir" = sedang memahami atau masih mendengarkan. */
  const pikir = !!answer.loading || (!cari && !answer.speak && !answer.options?.length)
  const jenis = pikir ? 'pikir' : answer.options?.length ? 'tanya' : answer.bars?.length ? 'banding'
    : cari || answer.rows?.length ? 'daftar' : 'total'

  const card = (
    <div role={cari ? 'dialog' : 'status'} aria-label={cari ? 'Hasil pencarian suara' : undefined}
         aria-live={cari ? undefined : 'polite'}
         /* Satu ukuran untuk semua jawaban; isi yang panjang digulir di dalam kartu. */
         className="ask-card h-[460px] max-h-[calc(100dvh-12rem)] min-h-0 overflow-y-auto overscroll-contain rounded-3xl p-4">
      <div className="flex items-center gap-0.5">
        {chat && <Logo size={24} className="mr-1.5 shrink-0" />}
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-muted">
          {answer.heard ? `“${answer.heard}”` : answer.title}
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
      {chat && answer.understood && (
        <p className="m-0 mt-0.5 text-[13px] text-muted">
          Dipahami sebagai <span className="font-semibold text-ink">“{answer.understood}”</span>
        </p>
      )}
      {cari && answer.chips?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {answer.chips.map((c) => (
            <span key={c} className="rounded-full bg-[var(--chip)] px-3 py-1 text-[13px] font-bold text-brand-600">{c}</span>
          ))}
        </div>
      )}
      <div className="mt-2.5"><AvaraAdegan jenis={jenis} /></div>
      {(answer.caption || (answer.heard && answer.title)) && (
        <div className={'mt-3 text-[13px] text-muted' + (pikir ? ' text-center' : '')}>{answer.caption || answer.title}</div>
      )}
      {answer.value && <div className={'mt-0.5 text-[28px] font-extrabold leading-tight' + (pikir ? ' mt-3 text-center !text-[20px]' : '')}>{answer.value}</div>}
      {answer.detail && <p className={'m-0 mt-1 text-[13px] leading-snug text-muted' + (pikir ? ' text-center' : '')}>{answer.detail}</p>}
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
      {answer.rows?.length > 0 && (
        <div className="mt-3 border-t border-line pt-1">
          {answer.rows.map((t) => (
            <TxRow key={t.id} x={t} accName={accName} catName={catName} catIcon={catIcon} invName={invName}
                   onOpen={(x) => { closeNow(); onOpenTx?.(x) }} />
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
  )

  /* Tepi bercahaya gradasi yang memudar masuk saat jawaban muncul (gaya sama dengan pil AI; lihat
     `.voice-pill`/`.ask-edge` di index.css). Pembungkus, bukan pseudo-elemen kartu, karena kartu
     jawaban utuh bisa menggulir (`overflow-y-auto`) dan akan memotong cahayanya. Hasil cari
     (`cari`) tidak diberi: kartunya sendiri yang menggulir di dalam wadah ber-overflow. */
  const framed = cari ? card : (
    <div className="voice-pill ask-edge is-live flex min-h-0 flex-col rounded-3xl">
      <span aria-hidden="true" className="voice-pill-glow" />
      {card}
    </div>
  )

  return (
    <>
      {!hidden && (
        <button type="button" aria-label="Tutup jawaban" tabIndex={-1} onClick={close}
                className={'ask-scrim fixed inset-0 z-[45] cursor-default touch-none ' + (leaving ? 'ask-scrim-out' : 'ask-scrim-in')} />
      )}
      {chat ? (
        /* Tumpukan: kartu, saran, kolom tanya. Dasarnya naik di atas keyboard; kartu menggulir bila
           layar pendek. */
        <div className={'fixed inset-x-3 z-[46] mx-auto flex max-w-md flex-col gap-2.5 lg:inset-x-auto lg:right-5 lg:mx-0 lg:w-[480px] lg:max-w-none' + out + (hidden ? ' hidden' : '')}
             style={{
               bottom: 'calc(var(--vv-bottom, 0px) + max(0.75rem, env(safe-area-inset-bottom)))',
               maxHeight: 'calc(100dvh - var(--vv-bottom, 0px) - 1.5rem)',
             }}>
          {framed}
          {!dictating && (
            <div className="ask-rise-2 flex shrink-0 gap-2 overflow-x-auto px-0.5 py-0.5 [scrollbar-width:none]">
              {followChips(answer.follow?.type).map((c) => (
                <button key={c.label} type="button" onClick={() => ask(c.text)}
                        className="min-h-10 shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-line bg-white px-4 text-[13px] font-bold text-brand-600">
                  {c.label}
                </button>
              ))}
            </div>
          )}
          <div className="ask-rise-3 shrink-0">
            <AskBar follow voice={voice} draft={text} onDraft={onText} onSend={ask}
                    onMic={onMic} onStopMic={onStopMic} dictating={dictating} />
          </div>
        </div>
      ) : (
        /* Dasarnya sejajar dengan kartu percakapan (di atas tempat saran + kolom tanya). */
        <div className={'fixed inset-x-3 bottom-[calc(7.25rem+max(0.75rem,env(safe-area-inset-bottom)))] z-[46] mx-auto flex max-w-md flex-col lg:inset-x-auto lg:right-5 lg:mx-0 lg:w-[480px] lg:max-w-none'
               + out + (hidden ? ' hidden' : '')}>
          {framed}
        </div>
      )}
    </>
  )
}
