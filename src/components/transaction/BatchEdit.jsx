/* Memperbaiki SATU baris dari tinjauan beberapa transaksi suara (`BatchReview`).

   Pengenal suara sering keliru (nama "gajih", nominal "20 juta" padahal "2 juta"),
   dan dulu baris yang salah hanya bisa dibuang. Di sini semua isian baris bisa
   diubah: jenis, nominal, catatan, kategori, wallet, tanggal. Pendukungnya:
   - kutipan ucapan tetap tampil di atas,
   - usulan satu ketukan untuk nominal besar dan catatan yang salah dengar,
   - "Ucapkan ulang" untuk mengisi ulang baris INI saja lewat suara,
   - panah untuk pindah baris tanpa kembali ke daftar.

   Perubahan ditulis ke salinan (`draft`) dan baru dikirim ke daftar saat "Simpan
   perubahan" atau saat pindah baris; tombol kembali membuangnya. Logikanya ada di
   `lib/chat/voiceBatchEdit.js` (diuji), komponen ini hanya menampilkan. */

import { useState } from 'react'
import { rupiah } from '../../lib/util/format'
import { clock, timeLabel } from '../../lib/util/dates'
import { input, label, pillBtn } from '../../lib/view/ui'
import { useVoice } from '../../lib/view/voice'
import { flagAmount, redictate, rowProblem, suggestNote } from '../../lib/chat/voiceBatchEdit'
import DateField from '../ui/DateField'
import MoneyInput from '../ui/MoneyInput'
import TimeWheel from '../ui/TimeWheel'
import SegTabs from '../ui/SegTabs'
import { VoiceWave } from '../ui/VoiceWave'
import Icon from '../ui/Icon'
import { orderByInduk, walletLabel } from '../../lib/finance/walletInduk'
import { kategoriPilihan } from '../../lib/finance/kategoriSistem'

const KINDS = [
  { key: 'pengeluaran', label: 'Pengeluaran' },
  { key: 'pemasukan', label: 'Pemasukan' },
  { key: 'transfer', label: 'Transfer' },
]
const chip = 'min-h-10 shrink-0 cursor-pointer rounded-full bg-[var(--chip)] px-4 text-[13px] font-bold text-brand-600 hover:brightness-95'
const chipOn = 'min-h-10 shrink-0 cursor-pointer rounded-full bg-brand-500 px-4 text-[13px] font-bold text-white'
const navBtn = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--inset)] text-ink disabled:cursor-default disabled:opacity-40'

export default function BatchEdit({
  item, index, total, accounts, categories, rules = [], today,
  onSave, onRemove, onBack, onMove,
}) {
  const [draft, setDraft] = useState(item)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [clarify, setClarify] = useState(null)
  const [showTime, setShowTime] = useState(false)
  const set = (patch) => { setDraft((d) => ({ ...d, ...patch })); setError(''); setNote('') }

  /* Ucapan ulang: hanya baris ini yang berubah. Pilihan ambigu ditawarkan sebagai chip. */
  const voice = useVoice((said) => {
    voice.cancel()
    const r = redictate(draft, said, { accounts, categories, rules }, today)
    if (r.kind === 'ok') { setDraft((d) => ({ ...d, ...r.patch })); setClarify(null); setError(''); setNote('Diperbarui dari suara. Periksa lagi sebelum menyimpan.') }
    else if (r.kind === 'clarify') { setClarify(r); setError('') }
    else { setClarify(null); setError(r.error) }
  })

  const cats = kategoriPilihan(categories, draft.kind)
  const big = flagAmount({ amount: draft.amount })
  const fixNote = suggestNote(draft.note, categories, draft.kind)
  const wallet = accounts.find((a) => a.id === draft.accountId)
  const isTransfer = draft.kind === 'transfer'

  const changeKind = (kind) => {
    if (kind === draft.kind) return
    set({ kind, categoryId: '', toId: kind === 'transfer' ? draft.toId : '' })
  }

  /* Simpan ke daftar; galat baris menahan pindah/simpan. */
  const commit = () => {
    const problem = rowProblem(draft, index + 1)
    if (problem) { setError(problem); return false }
    onSave({ ...draft, note: draft.note?.trim() ?? '', checked: true, blank: false })
    return true
  }
  const move = (dir) => { if (commit()) onMove(dir) }
  const save = () => { if (commit()) onBack() }

  return (
    <div>
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} aria-label="Kembali ke daftar" className={navBtn}>
          <Icon name="chevron-left" size={18} />
        </button>
        <div className="min-w-0 flex-1">
          <h3 className="m-0 text-[22px] font-extrabold tracking-tight">Edit transaksi</h3>
          <p className="m-0 text-[13px] text-muted">Baris {index + 1} dari {total}</p>
        </div>
        <button type="button" onClick={() => move(-1)} disabled={index === 0} aria-label="Baris sebelumnya" className={navBtn}>
          <Icon name="chevron-left" size={16} />
        </button>
        <button type="button" onClick={() => move(1)} disabled={index >= total - 1} aria-label="Baris berikutnya" className={navBtn}>
          <Icon name="chevron-right" size={16} />
        </button>
      </div>

      {/* Yang terdengar + ucapkan ulang */}
      <div className="mt-3 flex items-center gap-2 rounded-box bg-[var(--chip2)] py-2 pl-3.5 pr-2">
        {voice.on ? (
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-brand-600">Mendengarkan baris {index + 1}…</span>
            <span className="block truncate text-[15px] font-bold">{voice.text || 'Sebut baris ini saja'}</span>
          </div>
        ) : (
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-muted">Terdengar</span>
            <span className="block truncate text-[13px]">{draft.heard ? `“${draft.heard}”` : 'Ditambahkan manual'}</span>
          </div>
        )}
        {voice.supported && (
          voice.on ? (
            <div className="voice-shell h-11 w-28 shrink-0 rounded-full">
              <div className="flex h-full items-center rounded-full bg-white pr-1">
                <VoiceWave voice={voice} />
                <button type="button" onClick={voice.toggle} aria-label="Berhenti mendengarkan"
                        className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-brand-500 text-white">
                  <Icon name="mic" size={16} />
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => { setClarify(null); setError(''); voice.toggle() }}
                    className="flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--chip)] px-3.5 text-[13px] font-bold text-brand-600">
              <Icon name="mic" size={16} /> Ucapkan ulang
            </button>
          )
        )}
      </div>
      {clarify && (
        <div className="mt-2 rounded-box bg-[var(--chip2)] px-3.5 py-3">
          <p className="m-0 text-[13px] font-semibold">{clarify.title ?? 'Maksudmu yang mana?'}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {clarify.options.map((o) => (
              <button key={o.id} type="button" className={chip}
                      onClick={() => { setDraft((d) => ({ ...d, ...o.patch })); setClarify(null); setNote('Diperbarui dari suara. Periksa lagi sebelum menyimpan.') }}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {note && <p role="status" className="mb-0 mt-2 text-[12.5px] font-semibold text-pos">{note}</p>}

      <SegTabs className="mt-4" label="Jenis transaksi" items={KINDS} value={draft.kind} onChange={changeKind} />

      {/* Nominal */}
      <label htmlFor="batch-amount" className={label}>Nominal</label>
      <div className={'rounded-box border-2 bg-white px-4 py-2.5 ' + (big ? 'border-neg' : 'border-line')}>
        <MoneyInput id="batch-amount" bare large value={draft.amount ? String(draft.amount) : ''}
                    onChange={(v) => set({ amount: Number(v) || 0 })} />
      </div>
      {big && (
        <div className="mt-2 flex items-center gap-2 rounded-tile bg-[var(--warn-bg)] py-2 pl-3 pr-2 text-[var(--amber)]">
          <span className="min-w-0 flex-1 text-[12.5px] font-semibold leading-snug">
            {big.suggest
              ? <>Nominal besar. Maksudmu <b>{rupiah(big.suggest)}</b>?</>
              : 'Nominal besar. Pastikan sudah benar.'}
          </span>
          {big.suggest && (
            <button type="button" onClick={() => set({ amount: big.suggest })}
                    className="min-h-11 shrink-0 cursor-pointer rounded-full bg-brand-500 px-3.5 text-[13px] font-extrabold text-white">
              Pakai ini
            </button>
          )}
        </div>
      )}

      {/* Catatan */}
      <label htmlFor="batch-note" className={label}>Catatan</label>
      <textarea id="batch-note" className={input + ' min-h-[88px] resize-none'} rows={3} value={draft.note ?? ''} placeholder="Opsional"
                onChange={(e) => set({ note: e.target.value })} />
      {fixNote && (
        <div className="mt-2 flex items-center gap-2 text-[12px] text-muted">
          Maksudmu:
          <button type="button" className={chip} onClick={() => set({ note: fixNote })}>{fixNote}</button>
        </div>
      )}

      {/* Kategori */}
      {!isTransfer && (
        <>
          <span className={label}>Kategori</span>
          <div role="group" aria-label="Kategori" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {cats.map((c) => (
              <button key={c.id} type="button" aria-pressed={c.id === draft.categoryId}
                      className={c.id === draft.categoryId ? chipOn : chip}
                      onClick={() => set({ categoryId: c.id === draft.categoryId ? '' : c.id })}>
                {c.name}
              </button>
            ))}
            {!cats.length && <span className="text-[13px] text-muted">Belum ada kategori untuk jenis ini.</span>}
          </div>
        </>
      )}

      {/* Wallet */}
      <label htmlFor="batch-wallet" className={label}>{draft.kind === 'pemasukan' ? 'Masuk ke' : 'Dari wallet'}</label>
      <select id="batch-wallet" className={input} value={draft.accountId} onChange={(e) => set({ accountId: e.target.value })}>
        <option value="">Pilih wallet</option>
        {orderByInduk(accounts).map((a) => <option key={a.id} value={a.id}>{walletLabel(a, accounts)} · {rupiah(a.balance)}</option>)}
      </select>
      {wallet && <p className="mb-0 mt-1 text-xs text-muted">Saldo: {rupiah(wallet.balance)}</p>}
      {isTransfer && (
        <>
          <label htmlFor="batch-to" className={label}>Ke wallet</label>
          <select id="batch-to" className={input} value={draft.toId} onChange={(e) => set({ toId: e.target.value })}>
            <option value="">Pilih wallet tujuan</option>
            {orderByInduk(accounts).filter((a) => a.id !== draft.accountId).map((a) => <option key={a.id} value={a.id}>{walletLabel(a, accounts)} · {rupiah(a.balance)}</option>)}
          </select>
        </>
      )}

      {/* Tanggal */}
      <span className={label}>Tanggal</span>
      <DateField value={draft.date || today} onChange={(date) => set({ date })} />

      {/* Jam: kosong = tanpa jam (baris lama tetap urut lewat waktu simpan). */}
      <span className={label}>Jam</span>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setShowTime((v) => !v)} aria-expanded={showTime} className={chip}>
          {draft.time ? timeLabel(draft.time) : 'Tanpa jam'}
        </button>
        {draft.time && (
          <button type="button" onClick={() => { set({ time: '' }); setShowTime(false) }}
                  className="min-h-11 cursor-pointer text-[13px] font-bold text-neg">
            Hapus jam
          </button>
        )}
      </div>
      {showTime && (
        <div className="mt-1 rounded-box bg-white px-2 pb-1.5">
          <TimeWheel compact value={timeLabel(draft.time) || clock()} onChange={(v) => set({ time: v })} />
          <div className="flex justify-end px-2 pb-1">
            <button type="button" onClick={() => set({ time: clock() })}
                    className="min-h-11 cursor-pointer text-[13px] font-extrabold text-brand-600">
              Sekarang
            </button>
          </div>
        </div>
      )}

      {error && <p role="alert" className="mb-0 mt-3 text-[13px] font-semibold text-neg">{error}</p>}

      <div className="mt-5 flex items-center gap-2.5">
        <button type="button" onClick={() => onRemove(index)}
                className="flex min-h-[52px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--alert-bg)] px-5 text-[14px] font-bold text-neg">
          <Icon name="trash" size={16} /> Hapus
        </button>
        <button type="button" onClick={save} className={pillBtn + ' !min-h-[52px] flex-1 !text-[16px]'}>
          Simpan perubahan
        </button>
      </div>
    </div>
  )
}
