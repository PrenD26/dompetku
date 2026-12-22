import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { today } from '../../lib/finance/investasi'
import WalletPick from '../wallet/WalletPick'
import { clock } from '../../lib/util/dates'
import { QCHIP, SheetHead, AmountHead, WhenNote, SubmitBar } from './GroupFormParts'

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
  const quick = [[500000, 'Rp 500rb'], [1000000, 'Rp 1jt']].filter(([n]) => n < max)
  const pickAmount = (n) => { setAmount(String(n)); setError('') }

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
      <SheetHead title="Tarik dana" sub={group.name} onClose={onClose} />

      <AmountHead id="grp-tarik" label="Nominal tarik" alert={over} value={amount} onChange={(v) => { setAmount(v); setError('') }}>
        {over ? `Melebihi bagianmu (${rupiah(max)})`
          : nominal > 0 ? <>Sisa bagianmu <b className="text-ink">{rupiah(max - nominal)}</b></>
            : <>Bagianmu yang bisa ditarik <b className="text-ink">{rupiah(max)}</b></>}
      </AmountHead>

      {max > 0 && (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {quick.map(([n, text]) => (
            <button key={n} type="button" className={QCHIP} onClick={() => pickAmount(n)}>{text}</button>
          ))}
          <button type="button" className={QCHIP} onClick={() => pickAmount(max)}>Tarik semua</button>
        </div>
      )}

      <WalletPick card wallets={wallets} value={walletId} onChange={setWalletId} title="Masuk ke wallet" allowNone={false} />

      <WhenNote date={date} onDate={setDate} time={time} onTime={setTime} note={note} onNote={setNote} />

      {error && <p role="alert" className="mb-0 mt-3 px-2 text-sm text-neg">{error}</p>}
      <SubmitBar disabled={busy || over || max === 0}>
        {busy ? 'Memproses...' : nominal > 0 && !over ? `Tarik ${rupiah(nominal)}` : 'Tarik dana'}
      </SubmitBar>
    </form>
  )
}
