import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { today } from '../../lib/finance/investasi'
import { pillBtn, pillBtn2, input, label } from '../../lib/view/ui'
import MoneyInput from '../ui/MoneyInput'
import DateField from '../ui/DateField'
import TimeWheel from '../ui/TimeWheel'
import WalletPick from '../wallet/WalletPick'
import { clock } from '../../lib/util/dates'

export default function GroupWithdrawForm({ group, wallets, share, balance, onSaved, onClose }) {
  const max = Math.max(0, Math.min(share, balance))
  const [walletId, setWalletId] = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(today())
  const [time, setTime] = useState(clock())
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
      <h3 className="text-lg font-extrabold">Tarik dari tabungan</h3>
      <div className="mt-3 rounded-box bg-brand-100 px-4 py-4 text-sm">
        <div className="flex justify-between"><span className="text-muted">Bagianmu</span><b>{rupiah(share)}</b></div>
        <div className="flex justify-between"><span className="text-muted">Maksimal ditarik</span><b>{rupiah(max)}</b></div>
      </div>

      <WalletPick wallets={wallets} value={walletId} onChange={setWalletId} title="Masuk ke wallet" allowNone={false} />
      <p className="mb-0 mt-1 text-xs text-muted">Dicatat sebagai transfer ke walletmu.</p>

      <label className={label}>Nominal</label>
      <MoneyInput value={amount} onChange={(v) => { setAmount(v); setError('') }} />
      <button type="button" className="mt-2 cursor-pointer rounded-full bg-[var(--chip)] px-3 py-1.5 text-xs font-bold text-brand-600"
              onClick={() => setAmount(String(max))}>Tarik semua bagianmu</button>
      {over && <p role="alert" className="mt-2 text-xs text-neg">Melebihi bagianmu ({rupiah(max)}).</p>}

      <label className={label}>Keterangan (opsional)</label>
      <textarea className={input + ' min-h-[88px] resize-none'} rows={3} value={note}
                onChange={(e) => setNote(e.target.value)} />
      <label className={label}>Tanggal</label>
      <DateField value={date} onChange={setDate} />

      <div className="mt-3 rounded-card bg-[var(--inset)] px-2 pb-1.5 pt-2">
        <div className="flex items-center justify-between px-3">
          <span className="text-[13px] font-medium text-muted">Waktu</span>
          <button type="button" onClick={() => setTime(clock())}
                  className="cursor-pointer text-[13px] font-semibold text-brand-600">
            Sekarang
          </button>
        </div>
        <TimeWheel compact value={time} onChange={setTime} />
      </div>

      {error && <p role="alert" className="mt-3 rounded-xl bg-[#FBEAE8] px-3 py-2 text-sm text-neg">{error}</p>}
      <div className="mt-6 flex gap-2">
        <button type="button" className={pillBtn2 + ' px-6'} onClick={onClose}>Batal</button>
        <button className={pillBtn + ' flex-1'} disabled={busy || over || max === 0}>{busy ? 'Memproses...' : 'Tarik'}</button>
      </div>
    </form>
  )
}