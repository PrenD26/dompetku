import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { pillDanger, pillBtn2, input, label } from '../../lib/view/ui'
import Icon from '../ui/Icon'
import { toast } from '../../lib/view/toast'
import { orderByInduk, walletLabel } from '../../lib/finance/walletInduk'

export default function GroupLeave({ group, wallets, estimate, onDone, onClose }) {
  const [walletId, setWalletId] = useState((wallets.find((w) => w.kind === 'tunai') ?? wallets[0])?.id ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const leave = async () => {
    setBusy(true)
    const { error } = await supabase.rpc('leave_group', { p_gid: group.id, p_account: walletId || null })
    setBusy(false)
    if (error) return setError(error.message)
    onDone()
  toast.success('Kamu sudah keluar dari tabungan')
  }

  return (
    <div className="soft-form">
      <span className="mx-auto mt-1 grid h-14 w-14 place-items-center rounded-full bg-[var(--alert-bg)] text-neg">
        <Icon name="logout" size={24} />
      </span>
      <h3 className="mt-3 text-center text-lg font-extrabold">Keluar dari {group.name}?</h3>
      <p className="mx-auto mt-2 max-w-[28rem] text-center text-[13px] leading-relaxed text-muted">
        Setelah 24 jam, setoran bersihmu (setoran dikurangi pengeluaran yang kamu catat) ditarik dari
        tabungan dan masuk ke wallet pilihanmu sebagai pemasukan. Anggota lain diberi tahu supaya
        memperbarui data tabungan.
      </p>
      <div className="mt-5 rounded-box bg-brand-100 px-4 py-4 text-center">
        <div className="text-xs text-muted">Perkiraan penarikan</div>
        <div className="text-[28px] font-extrabold tabular-nums text-brand-600">{rupiah(estimate)}</div>
        <div className="text-[11px] text-muted">tidak melebihi saldo tabungan saat itu</div>
      </div>
      <label className={label}>Masuk ke wallet</label>
      <select className={input} value={walletId} onChange={(e) => setWalletId(e.target.value)}>
        {orderByInduk(wallets).map((w) => <option key={w.id} value={w.id}>{walletLabel(w, wallets)}</option>)}
      </select>
      {error && <p role="alert" className="mt-3 rounded-xl bg-[var(--alert-bg)] px-3 py-2 text-sm text-neg">{error}</p>}
      <div className="mt-6 flex gap-2">
        <button className={pillBtn2 + ' px-6'} onClick={onClose}>Batal</button>
        <button className={pillDanger + ' flex-1'} disabled={busy} onClick={leave}>{busy ? 'Memproses...' : 'Keluar dari tabungan'}</button>
      </div>
    </div>
  )
}
