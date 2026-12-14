import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { today } from '../../lib/finance/investasi'
import { pillBtn, input } from '../../lib/view/ui'
import MoneyInput from '../ui/MoneyInput'
import DateField from '../ui/DateField'
import TimeWheel from '../ui/TimeWheel'
import WalletPick from '../wallet/WalletPick'
import Icon from '../ui/Icon'
import { clock } from '../../lib/util/dates'

const chip = 'min-h-9 cursor-pointer rounded-full bg-[var(--chip)] px-3.5 text-[13px] font-bold text-brand-600 hover:brightness-95'

export default function GroupWithdrawForm({ group, wallets, share, balance, onSaved, onClose }) {
  const max = Math.max(0, Math.min(share, balance))
  const [walletId, setWalletId] = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(today())
  const [time, setTime] = useState(clock())
  const [showTime, setShowTime] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const nominal = Number(amount) || 0
  const over = nominal > max

  const submit = async (e) => {
    e.preventDefault()
    if (!walletId) return setError('Pilih wallet tujuan penarikan')
    if (!nominal) return setError('Nominal harus lebih dari 0')
    if (over) return setError('Penarikan melebihi bagianmu')
    setBusy(true)
    const { error } = await supabase.rpc('group_withdraw', {
      p_group: group.id, p_account: walletId, p_amount: nominal, p_note: note.trim() || null, p_date: date, p_time: time,
    })
    setBusy(false)
    if (error) return setError(error.message)
    onSaved()
  }

  return (
    <form className="soft-form" onSubmit={submit}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="m-0 text-xl font-extrabold">Tarik dana</h3>
          <div className="mt-0.5 truncate text-[13px] text-muted">{group.name}</div>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup"
                className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--chip)] text-brand-600">
          <Icon name="x" size={18} />
        </button>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 rounded-box bg-brand-100 px-4 py-3.5">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-brand-600">Bagianmu yang bisa ditarik</div>
          <div className="mt-0.5 text-[17px] font-extrabold tabular-nums">{rupiah(max)}</div>
        </div>
        <button type="button" className={chip + ' shrink-0 !bg-[var(--surface)]'}
                onClick={() => { setAmount(String(max)); setError('') }}>Tarik semua</button>
      </div>

      <div className="mt-6 text-center">
        <label htmlFor="grp-tarik" className="block text-[13px] font-semibold text-muted">Nominal</label>
        <div className="mt-1">
          <MoneyInput bare hero center id="grp-tarik" value={amount} onChange={(v) => { setAmount(v); setError('') }} />
        </div>
        {over
          ? <p role="alert" className="mb-0 mt-2 text-xs text-neg">Melebihi bagianmu ({rupiah(max)}).</p>
          : nominal > 0 && <p className="mb-0 mt-2 text-[13px] text-muted">Sisa bagianmu setelah tarik: <b className="text-ink">{rupiah(max - nominal)}</b></p>}
      </div>

      <WalletPick wallets={wallets} value={walletId} onChange={setWalletId} title="Masuk ke wallet" allowNone={false} />
      <p className="mb-0 mt-1 text-xs text-muted">Dicatat sebagai transfer ke walletmu.</p>

      <div className="mt-4 overflow-hidden rounded-card bg-[var(--chip2)]">
        <div className="flex items-center gap-2 px-4">
          <div className="min-w-0 flex-1">
            <DateField bare label="Tanggal" short value={date} onChange={setDate} />
          </div>
          <button type="button" onClick={() => setShowTime((s) => !s)} aria-expanded={showTime}
                  className={chip + ' flex shrink-0 items-center gap-1.5'}>
            <Icon name="clock" size={14} />{time || 'Jam'}
          </button>
        </div>
        {showTime && (
          <div className="px-2 pb-1.5">
            <div className="flex items-center justify-end px-3">
              <button type="button" onClick={() => setTime(clock())}
                      className="cursor-pointer text-[13px] font-semibold text-brand-600">
                Sekarang
              </button>
            </div>
            <TimeWheel compact value={time} onChange={setTime} />
          </div>
        )}
        <div aria-hidden="true" className="mx-4 h-px bg-line" />
        <input className={input + ' !min-h-14 !rounded-none !border-0 !bg-transparent px-4'} aria-label="Keterangan"
               value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tambah catatan (opsional)" />
      </div>

      {error && <p role="alert" className="mt-3 rounded-xl bg-[#FBEAE8] px-3 py-2 text-sm text-neg">{error}</p>}
      <button className={pillBtn + ' mt-6 w-full'} disabled={busy || over || max === 0}>
        {busy ? 'Memproses...' : nominal > 0 ? `Tarik ${rupiah(nominal)}` : 'Tarik dana'}
      </button>
    </form>
  )
}
