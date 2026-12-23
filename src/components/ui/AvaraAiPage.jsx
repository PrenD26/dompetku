/* Halaman percakapan Avara AI. Menggantikan pil ketik dan kartu jawaban yang melayang.

   Dibuka dengan mengetuk tombol AI, atau otomatis saat ada jawaban (mis. dari tahan tombol AI).
   Satu layar: header ringkas, riwayat percakapan, saran lanjutan, lalu kolom tanya yang menempel di
   dasar (naik di atas keyboard lewat `--vv-bottom`, lihat `lib/view/viewport.js`). Di laptop jadi panel
   di kanan, tanpa latar gelap.

   - Pertanyaan = gelembung aksen di kanan; jawaban = kartu putih di kiri, di dalam alur yang sama.
   - Pilihan klarifikasi dan tombol aksi (Lihat semua di Cari, Sebut lagi) hanya hidup di jawaban
     TERBARU: keduanya bekerja lewat `voiceAnswer` Dashboard (lihat `useVoiceFlow`).
   - Dikte dari tombol mik: kolom berubah jadi gelombang suara, kalimat yang terdengar tampil sebagai
     gelembung putus-putus. Batang berhenti = hentikan dan KIRIM; silang = batalkan.
   - Riwayat dikumpulkan `useAiThread`; halaman ini hanya menggambar.
   - Suara jawaban ("Suara AI") memakai pengaturan yang sama dengan sebelumnya (`speak.js`).
   Gaya `.ai-page*` ada di `styles/asisten.css`. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from './Icon'
import AskBar from './AskBar'
import Logo, { LogoMark } from './Logo'
import VoiceMist from './VoiceMist'
import TxRow from '../transaction/TxRow'
import { setTts, speak, stopSpeak, ttsOn } from '../../lib/view/speak'
import { followChips } from '../../lib/chat/voiceAsk'
import { lockScroll, unlockScroll } from '../../lib/view/scrolllock'
import { reduced } from '../../lib/view/smooth'
import { gerakMs } from '../../lib/view/gerak'
import { askValue } from '../../lib/view/voicePill'

const HEAD_BTN = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink disabled:cursor-default disabled:opacity-35'
const GREET_MS = 34
/* Cadangan bila `animationend` halaman tidak datang (gerak Mati, tab di latar belakang). */
const SETTLE_MS = 700

/* Teks sapaan diketik satu huruf per satu huruf saat halaman kosong tampil.
   Di gerak Mati langsung utuh; di Halus ketikannya lebih cepat (gerakMs).
   State disetel ulang sebelum dicat supaya sapaan yang sama tidak sempat tampil
   utuh sekejap saat halaman dibuka lagi atau percakapan baru dimulai. */
function useTypedText(text, active, ready = true) {
  const on = active && !reduced()
  const [typed, setTyped] = useState({ text: '', on: false, n: 0 })
  useLayoutEffect(() => {
    if (!on) {
      setTyped((c) => (c.on ? { text, on: false, n: 0 } : c))
      return undefined
    }
    setTyped({ text, on: true, n: 0 })
    /* `ready` = halaman sudah selesai naik. Sebelum itu teks kosong dengan kursor berkedip; ketikan (dan
       render ulangnya tiap 34 ms) baru mulai sesudahnya, jadi tidak berebut dengan gerak naik halaman. */
    if (!ready) return undefined
    let i = 0
    const step = Math.max(12, gerakMs(GREET_MS))
    const id = setInterval(() => {
      i += 1
      setTyped({ text, on: true, n: i })
      if (i >= text.length) clearInterval(id)
    }, step)
    return () => clearInterval(id)
  }, [text, on, ready])
  if (!on) return { text, typing: false }
  const n = typed.text === text && typed.on ? typed.n : 0
  return { text: text.slice(0, n), typing: n < text.length }
}

/* Judul sapaan. Dipisah dari halaman supaya state ketikan (berganti tiap 34 ms) hanya merender ulang judul ini,
   bukan seluruh halaman (kabut, daftar contoh, kolom tanya). */
function Greeting({ greetText, active, ready }) {
  const greet = useTypedText(greetText, active, ready)
  return (
    <h3 className="m-0 min-h-[2.5em] w-full whitespace-pre-line text-[26px] font-extrabold leading-tight" aria-label={greetText.replace('\n', ' ')}>
      <span aria-hidden="true">{greet.text}</span>
      {greet.typing && <span aria-hidden="true" className="ai-caret" />}
    </h3>
  )
}

/* Contoh di layar kosong. `fill`: mengisi kolom (belum mengirim), dipakai untuk perintah catat supaya
   nominalnya bisa diganti dulu. */
const SARAN = [
  { icon: 'chart', title: 'Pengeluaran bulan ini', sub: 'Dibanding bulan lalu', text: 'pengeluaran bulan ini' },
  { icon: 'wallet', title: 'Total kekayaan', sub: 'Semua dompet dan investasi', text: 'total kekayaan' },
  { icon: 'plus', title: 'Catat: makan siang 35rb', sub: 'Diperiksa dulu sebelum tersimpan', text: 'makan siang 35rb', fill: true },
  { icon: 'search', title: 'Transaksi terbesar bulan lalu', sub: 'Lengkap dengan tanggal', text: 'transaksi terbesar bulan lalu' },
]

function Avatar() {
  return (
    <span aria-hidden="true" className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center">
      <Logo size={30} />
    </span>
  )
}

/* Gelembung yang baru muncul (`rise`) masuk dengan gerak dari pojok bawah (`ai-msg-user`). Pesan yang sudah
   ada di riwayat tidak dianimasikan lagi: gelembungnya sudah tampil sebagai `pending`. */
function UserBubble({ text, live = false, rise = false }) {
  return (
    <div className={'max-w-[80%] self-end rounded-[20px_20px_6px_20px] bg-brand-500 px-4 py-2.5 text-[15px] font-semibold leading-snug text-white'
      + (live ? ' outline-dashed outline-2 outline-offset-[3px] outline-[var(--a300)]' : '')
      + (rise ? ' ai-msg-user' : '')}>
      {text}
    </div>
  )
}

/* Pesan lebih lama dari ini dianggap sudah dibaca: tidak dianimasikan saat halaman dibuka ulang. */
const FRESH_MS = 2500

/* Baris jawaban asisten (avatar + kartu). Naik dan memudar masuk hanya bila jawabannya baru (`at` muda,
   atau tanpa `at` untuk kartu menunggu); keadaan ini dibaca sekali saat dipasang, jadi render ulang
   tidak mengulang geraknya. */
function AiRow({ at, children }) {
  const [fresh] = useState(() => at == null || Date.now() - at < FRESH_MS)
  return <div className={'flex items-start gap-2' + (fresh ? ' ai-msg-ai' : '')}>{children}</div>
}

function AnswerCard({ answer, active, onPick, onAction, onOpenTx, canAgain, tx }) {
  const [copied, setCopied] = useState(false)
  const cari = answer.kind === 'cari'
  const loading = !!answer.loading
  const copy = async () => {
    const parts = [answer.caption || answer.title, answer.value, answer.detail].filter(Boolean)
    try { await navigator.clipboard.writeText(parts.join('\n')) } catch { return }
    setCopied(true)
    setTimeout(() => setCopied(false), 1400)
  }
  const top = answer.bars?.length ? Math.max(...answer.bars.map((x) => x.amount), 1) : 1
  return (
    <div role="status" aria-live={active ? 'polite' : undefined}
         className="min-w-0 flex-1 rounded-[24px_24px_24px_8px] border border-line bg-white p-4"
         style={{ boxShadow: 'var(--shadow)' }}>
      {(answer.caption || answer.title) && (
        <div className="text-[13px] font-semibold text-muted">{answer.caption || answer.title}</div>
      )}
      {answer.understood && (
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
      {answer.value && (
        <div className={'mt-0.5 font-extrabold leading-tight ' + (cari ? 'text-[20px]' : 'text-[28px]')}>{answer.value}</div>
      )}
      {loading && (
        <div aria-hidden="true" className="mt-2 flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <i key={i} className="block h-2 w-2 animate-pulse rounded-full bg-brand-500/60" style={{ animationDelay: `${i * 160}ms` }} />
          ))}
        </div>
      )}
      {answer.detail && <p className="m-0 mt-1 text-[13px] leading-snug text-muted">{answer.detail}</p>}
      {answer.bars?.length > 0 && (
        <div className="mt-3 flex flex-col gap-2.5" aria-hidden="true">
          {answer.bars.map((b) => (
            <div key={b.label}>
              <div className="flex justify-between text-[12px] font-semibold text-muted"><span>{b.label}</span><span>{b.text}</span></div>
              <div className="mt-1 h-2 rounded-full bg-[var(--chip)]">
                <div className={'h-2 rounded-full bg-brand-500' + (b.strong ? '' : ' opacity-40')}
                     style={{ width: `${Math.max(b.amount > 0 ? 3 : 0, Math.round((b.amount / top) * 100))}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
      {answer.rows?.length > 0 && (
        <div className="mt-3 border-t border-line pt-1">
          {answer.rows.map((t) => (
            <TxRow key={t.id} x={t} accName={tx.accName} catName={tx.catName} catIcon={tx.catIcon} invName={tx.invName}
                   onOpen={(x) => onOpenTx?.(x)} />
          ))}
          {answer.more > 0 && <p className="m-0 pt-1 text-[13px] text-muted">+ {answer.more} transaksi lainnya</p>}
        </div>
      )}
      {active && answer.options?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {answer.options.map((o) => (
            <button key={o.id} type="button" onClick={() => onPick?.(o)}
                    className="min-h-10 cursor-pointer rounded-full bg-[var(--chip)] px-4 text-[14px] font-bold text-brand-600">
              {o.label}
            </button>
          ))}
          {answer.prefill && (
            <button type="button" onClick={() => onPick?.(null)}
                    className="min-h-10 cursor-pointer rounded-full px-3 text-[14px] font-bold text-muted">
              Tetap catat
            </button>
          )}
        </div>
      )}
      {active && cari && answer.actions?.length > 0 && (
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
      {!loading && !cari && answer.speak && (
        <div className="-mb-1 -ml-2 mt-2 flex gap-0.5">
          <button type="button" onClick={copy} aria-label={copied ? 'Jawaban tersalin' : 'Salin jawaban'}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-bold text-muted">
            <Icon name={copied ? 'check' : 'copy'} size={16} ui />{copied ? 'Tersalin' : 'Salin'}
          </button>
          <button type="button" onClick={() => speak(answer.speak)} aria-label="Dengarkan jawaban"
                  className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-bold text-muted">
            <Icon name="headphones" size={16} ui />Dengarkan
          </button>
        </div>
      )}
    </div>
  )
}

export default function AvaraAiPage({
  closing = false, hidden = false, name = '', voice, canVoice = false,
  msgs, pending = '', busy = false, answer = null,
  text = '', onText, onSend, onPick, onAction, onOpenTx, onClose, onNew,
  dictating = false, onMic, onStopMic, onCancelMic, canAgain = false,
  accName = {}, catName = {}, catIcon = {}, invName = {},
}) {
  const [on, setOn] = useState(ttsOn)
  const scroller = useRef(null)
  const empty = msgs.length === 0 && !pending && !answer
  const last = msgs[msgs.length - 1]
  /* Kartu menunggu: satu elemen (kunci tetap) untuk "sedang menjawab" dan "Sebentar…", supaya
     pergantian di antara keduanya tidak memasang ulang dan mengulang gerak masuknya. */
  const waiting = answer?.loading ? answer
    : (busy && pending ? { title: 'Avara AI', value: 'Sebentar…', loading: true } : null)
  const shown = dictating ? askValue({ draft: text, heard: voice?.text, dictating }) : ''
  const first = String(name ?? '').trim().split(/\s+/)[0]
  const greetText = `${first ? `Halo, ${first}.` : 'Halo.'}\nMau tahu apa hari ini?`
  /* Halaman sudah selesai naik. Kabut (blur besar + loop per frame) dan ketikan sapaan baru dimulai sesudahnya:
     keduanya berebut utas utama dan GPU dengan gerak naik 360 ms, yang terasa sebagai patah-patah. Pita tepi
     sudah ikut naik bersama halaman sejak awal. Tampil lagi dari tersembunyi (pil menutupi) mengulang gerak naik,
     jadi `settled` direset. */
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (hidden) { setSettled(false); return undefined }
    if (closing) return undefined
    const id = setTimeout(() => setSettled(true), reduced() ? 0 : SETTLE_MS)
    return () => clearTimeout(id)
  }, [hidden, closing])

  /* Halaman di belakang dikunci selama halaman ini tampil (sama dengan kartu jawaban sebelumnya). */
  useLayoutEffect(() => {
    if (hidden) return undefined
    lockScroll()
    return unlockScroll
  }, [hidden])

  /* Jawaban baru dibacakan setelah tampil, dan berhenti saat diganti atau halaman ditutup. */
  useEffect(() => {
    if (hidden || !answer?.speak || answer.loading) return undefined
    speak(answer.speak)
    return stopSpeak
  }, [answer, hidden])

  /* Selalu ke pesan terbaru. */
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: reduced() ? 'auto' : 'smooth' })
  }, [msgs.length, pending, answer?.loading, shown])

  const toggle = () => {
    const next = !on
    setOn(next)
    setTts(next)
  }

  const showChips = !dictating && !empty && !!last && last.role === 'ai' && last.answer === answer
    && last.answer.kind !== 'cari' && !!last.answer.speak && !last.answer.options?.length
  const chips = showChips ? followChips(last.answer.follow?.type) : []
  const tx = { accName, catName, catIcon, invName }

  return (
    <div role="dialog" aria-label="Avara AI"
         className={'ai-page fixed inset-x-0 top-0 z-[46] mx-auto flex flex-col bg-[var(--base)] text-ink lg:inset-x-auto lg:right-5 lg:top-5 lg:mx-0 lg:w-[480px] lg:rounded-3xl lg:border lg:border-line '
           + (closing ? 'ai-page-out pointer-events-none' : 'ai-page-in') + (hidden ? ' hidden' : '') + (dictating ? ' overflow-hidden' : '')}
         onAnimationEnd={(e) => { if (e.target === e.currentTarget && !closing && !hidden) setSettled(true) }}>
      <VoiceMist voice={voice} active={dictating} busy={busy || !!answer?.loading}
                 running={!hidden && !closing} ready={settled} />
      <header className="ai-safe-top flex shrink-0 items-center gap-1 px-2 pb-1">
        <button type="button" onClick={onClose} aria-label="Tutup Avara AI" className={HEAD_BTN}>
          <Icon name="chevron-left" size={24} />
        </button>
        <div className="flex min-w-0 flex-1 items-center gap-2 pl-1">
          <span className="grid"><LogoMark size={26} /></span>
          <h2 className="m-0 truncate text-[17px] font-extrabold">Avara AI</h2>
        </div>
        <button type="button" onClick={toggle} aria-pressed={on}
                aria-label={on ? 'Matikan suara jawaban' : 'Nyalakan suara jawaban'}
                className={HEAD_BTN + (on ? '' : ' opacity-45')}>
          <Icon name="headphones" size={22} ui />
        </button>
        <button type="button" onClick={onNew} disabled={empty} aria-label="Percakapan baru" className={HEAD_BTN}>
          <Icon name="plus" size={22} />
        </button>
      </header>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 pt-2 [scrollbar-width:none]">
        <div className="flex min-h-full flex-col justify-end gap-3.5">
          {empty ? (
            <div className="my-auto pb-2">
              <div className="mb-7 flex flex-col items-center gap-1.5 text-center">
                <span className="relative mb-2.5 grid h-[92px] w-[92px] place-items-center">
                  <span aria-hidden="true" className="pointer-events-none absolute -inset-4 rounded-full"
                        style={{ background: 'radial-gradient(circle closest-side at 50% 50%, color-mix(in srgb, var(--a500) 34%, transparent), transparent)' }} />
                  <Logo size={92} className="ai-logo relative" />
                </span>
                <Greeting greetText={greetText} active={!hidden} ready={settled} />
                <p className="m-0 max-w-[290px] text-[14px] leading-snug text-muted">
                  Tanya soal uangmu, atau catat transaksi dengan satu kalimat.
                </p>
              </div>
              <div className="mb-2 px-1 text-[13px] font-bold text-muted">Coba tanya</div>
              <div className="flex flex-col gap-2">
                {SARAN.map((s) => (
                  <button key={s.title} type="button" onClick={() => (s.fill ? onText?.(s.text) : onSend?.(s.text))}
                          className="flex min-h-[60px] w-full cursor-pointer items-center gap-3 rounded-[20px] border border-line bg-white py-2 pl-2.5 pr-3 text-left text-ink"
                          style={{ boxShadow: 'var(--shadow)' }}>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-[var(--chip)] text-brand-600">
                      <Icon name={s.icon} size={20} ui />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-bold">{s.title}</span>
                      <span className="block text-[13px] text-muted">{s.sub}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {msgs.map((m) => (m.role === 'user' ? (
                <UserBubble key={m.id} text={m.text} />
              ) : (
                <AiRow key={m.id} at={m.at}>
                  <Avatar />
                  <AnswerCard answer={m.answer} active={m.answer === answer} onPick={onPick} onAction={onAction}
                              onOpenTx={onOpenTx} canAgain={canAgain} tx={tx} />
                </AiRow>
              )))}
              {/* Gelembung dikte dan gelembung terkirim memakai kunci yang sama: saat dikte dikirim,
                  elemennya diteruskan (garis putus hilang), tidak muncul ulang. */}
              {pending && <UserBubble key="draft" text={pending} rise />}
              {waiting && (
                <AiRow key="wait">
                  <Avatar />
                  <AnswerCard answer={waiting} active={false} tx={tx} />
                </AiRow>
              )}
              {dictating && shown.trim() && <UserBubble key={pending ? 'live' : 'draft'} text={shown} live rise />}
            </>
          )}
        </div>
      </div>

      <div className="ai-safe-bottom shrink-0">
        {chips.length > 0 && (
          <div className="ai-chips-in flex gap-2 overflow-x-auto px-3 pb-2 pt-1 [scrollbar-width:none]">
            {chips.map((c) => (
              <button key={c.label} type="button" onClick={() => onSend?.(c.text)}
                      className="min-h-10 shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-line bg-white px-4 text-[13px] font-bold text-brand-600">
                {c.label}
              </button>
            ))}
          </div>
        )}
        <div className="px-3 pt-1">
          {/* Slot petunjuk selalu ada setinggi 20 px: saat dikte mulai, teks muncul tanpa menggeser isi. */}
          <div className="h-5 pb-2 text-center text-[12px] font-bold leading-none text-muted">
            {dictating ? 'Diam sebentar untuk mengirim' : ''}
          </div>
          {dictating ? (
            <div className="voice-pill mist-glow is-live relative block w-full rounded-[28px]">
              <span aria-hidden="true" className="voice-pill-glow" />
              <div className="relative flex min-h-14 items-center gap-2 rounded-[28px] bg-white py-1.5 pl-[18px] pr-1.5">
                <span className="ai-icon-in flex shrink-0"><LogoMark size={22} /></span>
                <span role="status" className="min-w-0 flex-1 truncate text-[15px] font-bold">Mendengarkan…</span>
                <button type="button" onClick={onCancelMic} aria-label="Batalkan"
                        className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--chip)] text-brand-600">
                  <Icon name="x" size={20} />
                </button>
                <button type="button" onClick={onStopMic} aria-label="Berhenti dan kirim"
                        className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-brand-500">
                  <span aria-hidden="true" className="block h-3.5 w-3.5 rounded-[4px] bg-white" />
                </button>
              </div>
            </div>
          ) : (
            <AskBar follow={!empty} voice={voice} draft={text} onDraft={onText} onSend={onSend}
                    onMic={canVoice ? onMic : undefined} />
          )}
        </div>
      </div>
    </div>
  )
}
