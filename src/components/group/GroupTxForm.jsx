import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { today } from '../../lib/finance/investasi'
import { pillBtn, pillBtn2, input, label } from '../../lib/view/ui'
import MoneyInput from '../ui/MoneyInput'
import DateField from '../ui/DateField'
import TimeWheel from '../ui/TimeWheel'
import WalletPick from '../wallet/WalletPick'
import SegTabs from '../ui/SegTabs'
import { clock, timeLabel } from '../../lib/util/dates'

export default function GroupTxForm({ group, balance, wallets = [], item, onSaved, onClose, onDelete }) {
  const [kind, setKind] = useState(item?.kind ?? 'pemasukan')
  const [category, setCategory] = useState(item?.category ?? '')
  const [amount, setAmount] = useState(item ? String(item.amount) : '')
  const [note, setNote] = useState(item?.note ?? '')
  const [date, setDate] = useState(item?.occurred_on ?? today())
  /* Catatan lama tanpa jam dibiarkan kosong sampai pengguna menggeser rodanya;
     catatan baru otomatis memakai jam perangkat. */
  const [time, setTime] = useState(item ? timeLabel(item.occurred_time) : clock())
  const [walletId, setWalletId] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const nominal = Number(amount) || 0
  const available = balance + (item?.kind === 'pengeluaran' ? Number(item.amount) : 0)
  const isNewDeposit = !item && kind === 'pemasukan'
  const wallet = wallets.find((w) => w.id === walletId)
  const short = (kind === 'pengeluaran' && nominal > available) || (isNewDeposit && !!wallet && nominal > Number(wallet.balance))

  const submit = async (e) => {
    e.preventDefault()
    if (!nominal) return setError('Nominal harus lebih dari 0')
    if (isNewDeposit && !walletId) return setError('Pilih wallet yang saldonya dipakai untuk setoran')
    if (short) return setError('Saldo tidak mencukupi')
    setBusy(true)
    let res
    if (isNewDeposit) {
      res = await supabase.rpc('group_deposit', {
        p_group: group.id, p_account: walletId, p_amount: nominal,
        p_category: null, p_note: note.trim() || null, p_date: date, p_time: time || null,
      })
    } else {
      const payload = { group_id: group.id, kind, amount: nominal, category: category || null, note: note.trim() || null, occurred_on: date, occurred_time: time || null }
      res = item
        ? await supabase.from('group_transactions').update(payload).eq('id', item.id)
        : await supabase.from('group_transactions').insert(payload)
    }
    setBusy(false)
    if (res.error) return setError(res.error.message)
    onSaved()
  }

  return (
    <form className="soft-form" onSubmit={submit}>
      <h3 className="text-lg font-extrabold">{item ? 'Ubah catatan' : 'Catatan'} · {group.name}</h3>

      {item ? (
        <p className="mb-0 mt-3 text-xs font-bold text-muted">{item.kind === 'pemasukan' ? 'Setoran' : 'Pengeluaran'}</p>
      ) : (
        <SegTabs label="Jenis catatan" value={kind} className="mt-4"
                 onChange={(k) => { setKind(k); setCategory(''); setError('') }}
                 items={[{ key: 'pemasukan', label: 'Setoran' }, { key: 'pengeluaran', label: 'Pengeluaran' }]} />
      )}

      {isNewDeposit && (
        <>
          <WalletPick wallets={wallets} value={walletId} onChange={setWalletId} title="Diambil dari wallet"
                      need={nominal} allowNone={false} />
          <p className="mb-0 mt-1 text-xs text-muted">Dicatat sebagai transfer dari walletmu.</p>
        </>
      )}
      {item?.ref_tx && (
        <p className="mb-0 mt-2 text-xs text-muted">Setoran ini terhubung ke walletmu. Mengubah nominal ikut menyesuaikan saldo wallet.</p>
      )}

{kind === 'pengeluaran' && ( <> </> )}

      <label className={label}>Nominal</label>
      <MoneyInput value={amount} onChange={(v) => { setAmount(v); setError('') }} />
      {kind === 'pengeluaran' && <p className="mb-0 mt-1 text-xs text-muted">Saldo tabungan: {rupiah(available)}</p>}
      {short && <p role="alert" className="mt-2 text-xs text-neg">Saldo tidak mencukupi.</p>}

      <label className={label}>Keterangan</label>
      <textarea className={input + ' min-h-[88px] resize-none'} rows={3} value={note}
                onChange={(e) => setNote(e.target.value)} placeholder="misal: tiket pesawat" />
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
        <button className={pillBtn + ' flex-1'} disabled={busy || short}>{busy ? 'Menyimpan...' : 'Simpan'}</button>
      </div>
      {item && onDelete && (
        <button type="button" onClick={onDelete}
                className="mt-3 w-full cursor-pointer rounded-full bg-[var(--alert-bg)] px-4 py-3 text-sm font-bold text-neg">
          Hapus catatan
        </button>
      )}
    </form>
  )
}