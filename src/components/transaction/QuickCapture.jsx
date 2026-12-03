import { useEffect, useRef, useState } from 'react'
import { rupiah } from '../../lib/util/format'
import { btn, btn2, input } from '../../lib/view/ui'
import { toast } from '../../lib/view/toast'
import { saveTransaction } from '../../lib/data/offline'
import { parseQuick, QUICK_EXAMPLE } from '../../lib/chat/quickCapture'
import { EYEBROW } from '../ui/PanelParts'
import Icon from '../ui/Icon'

const today = () => new Date().toLocaleDateString('en-CA')

const EXAMPLES = [
  QUICK_EXAMPLE,
  '+6000 gaji tunai',
  'pindah 50rb tunai>dana',
]

/* Sheet "Catat cepat" — dibuka dari notifikasi (atau dari mana pun yang
   memanggil `setPanel('catat-cepat')`). Satu kolom saja supaya jalurnya benar:
   ketuk notifikasi → ketik satu baris → Enter → tercatat.

   Parser dan penulisan TIDAK diduplikasi di sini: `parseQuick` memakai
   `parseChat` yang sama dengan bot, dan `saveTransaction` adalah jalur offline
   yang sudah dipakai panel Catat. Karena itu transaksi yang ditulis di sini
   identik dengan yang ditulis bot, termasuk pencocokan wallet dan kategori. */
export default function QuickCapture({ userId, accounts, categories, rules = [], lastAccountId, onSaved, onFull, onClose }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const field = useRef(null)

  /* Autofocus setelah panel selesai naik: memfokuskan saat animasi masih
     berjalan membuat Chrome menggulir sheet untuk "memperlihatkan" kolom. */
  useEffect(() => {
    const t = setTimeout(() => field.current?.focus(), 180)
    return () => clearTimeout(t)
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    if (busy || !text.trim()) return
    setBusy(true)
    setError('')

    const parsed = parseQuick(text, { accounts, categories, lastAccountId, rules }, today())
    if (!parsed.ok) {
      setBusy(false)
      setError(parsed.error)
      return
    }

    const { payload } = parsed
    const res = await saveTransaction(userId, payload)
    setBusy(false)
    if (res.error) { setError(res.error.message); return }

    const wallet = (id) => accounts.find((a) => a.id === id)?.name ?? 'Wallet'
    const where = payload.kind === 'transfer'
      ? `${wallet(payload.account_id)} → ${wallet(payload.to_account_id)}`
      : wallet(payload.account_id)
    const sign = payload.kind === 'pemasukan' ? '+' : payload.kind === 'pengeluaran' ? '−' : ''
    toast.success(
      res.queued
        ? `${sign}${rupiah(payload.amount)} · ${where} · disimpan di HP`
        : `${sign}${rupiah(payload.amount)} · ${where}`,
      { id: 'saved', duration: 3000 },
    )
    onSaved()
  }

  return (
    <div>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <span className={EYEBROW}>Catat cepat</span>
          <p className="mb-0 mt-1 text-[12px] leading-snug text-muted">
            Satu baris seperti di bot. Wallet, kategori, dan tanggal diisi otomatis.
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup"
                className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-2xl border border-line bg-[var(--surface)] text-muted">
          <Icon name="x" size={15} />
        </button>
      </div>

      <form onSubmit={submit} className="mt-3">
        <input
          ref={field}
          className={input + ' font-mono'}
          value={text}
          onChange={(e) => { setText(e.target.value); if (error) setError('') }}
          placeholder={QUICK_EXAMPLE}
          aria-label="Transaksi"
          aria-invalid={Boolean(error)}
          inputMode="text"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="done"
        />

        <div className="mt-2 flex flex-wrap gap-1.5">
          {EXAMPLES.map((e) => (
            <button key={e} type="button" onClick={() => { setText(e); setError(''); field.current?.focus() }}
                    className="max-w-full truncate rounded-full border border-line bg-[var(--base)] px-2.5 py-1 font-mono text-[10.5px] font-bold text-muted">
              {e}
            </button>
          ))}
        </div>

        {error && (
          <p className="mb-0 mt-2 whitespace-pre-line break-words rounded-xl bg-[var(--alert-bg)] px-3 py-2 text-[11.5px] leading-snug text-neg"
             role="alert">
            {error}
          </p>
        )}

        <div className="mt-3 flex gap-2">
          <button type="submit" disabled={busy || !text.trim()} className={btn + ' min-w-0 flex-1'}>
            <Icon name="check" size={16} />
            {busy ? 'Menyimpan…' : 'Simpan'}
          </button>
          <button type="button" onClick={onFull} disabled={busy}
                  className={btn2 + ' min-w-0 !px-3 !text-[12px]'}>
            Form lengkap
          </button>
        </div>
      </form>
    </div>
  )
}
