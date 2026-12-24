import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { kurangSaldo, shownAmount } from '../../lib/finance/paylater'
import { label, pillBtn } from '../../lib/view/ui'
import MoneyInput from '../ui/MoneyInput'
import DateField from '../ui/DateField'
import TimeWheel from '../ui/TimeWheel'
import Icon from '../ui/Icon'
import { clock } from '../../lib/util/dates'
import { EYEBROW, dateLabel } from '../ui/PanelParts'
import { KROW, KTile } from '../layout/KelolaHead'
import WalletMark from '../wallet/WalletMark'

/* Panel konfirmasi satu jadwal jatuh tempo. Dulu memakai useToastFrom dan
   menaruh "Batal" di samping Simpan; sekarang galat tampil inline dan tombol
   simpan selebar panel, dengan ✕ di judul karena `Modal` tidak punya tombol
   tutup bawaan. */

const closeBtn = 'grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--inset)] text-muted'

export default function ConfirmRecurring({ item, wallet, title, onSaved, onClose }) {
  const [amount, setAmount] = useState(String(item.amount))
  const [date, setDate] = useState(item.next_due)
  /* Pencatatan terjadi sekarang, jadi jam perangkat dipakai sebagai bawaan.
     Tetap bisa digeser bila transaksi dicatat belakangan. */
  const [time, setTime] = useState(clock())
  const [note, setNote] = useState(item.note ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const short = item.kind === 'pengeluaran' && kurangSaldo(wallet, amount)

  const submit = async (e) => {
    e.preventDefault()
    if (!Number(amount)) return setError('Nominal harus lebih dari 0')
    if (short) return setError('Saldo wallet tidak mencukupi')
    setBusy(true)
    const { error } = await supabase.rpc('confirm_recurring', {
      p_id: item.id, p_amount: Number(amount), p_date: date, p_note: note, p_time: time,
    })
    setBusy(false)
    if (error) return setError(error.message)
    onSaved()
  }

  return (
    <form onSubmit={submit}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className={EYEBROW}>Jadwal jatuh tempo</div>
          <h3 className="m-0 mt-1 break-words text-[28px] font-extrabold leading-tight tracking-tight">Catat {title}</h3>
        </div>
        <button type="button" className={closeBtn} onClick={onClose} aria-label="Tutup">
          <Icon name="x" size={15} />
        </button>
      </div>

      <p className="mt-2 text-sm text-muted">Periksa nominalnya dulu. Perubahan hanya berlaku untuk catatan kali ini.</p>

      <div className="mt-4 rounded-card bg-[var(--inset)] px-5 py-[18px]">
        <label htmlFor="conf-amount" className="block text-[13px] font-semibold text-muted">Nominal</label>
        <div className="mt-1"><MoneyInput id="conf-amount" bare large value={amount}
                                         onChange={(v) => { setAmount(v); setError('') }} /></div>
        <p className={'mt-1 text-[12.5px] ' + (short ? 'font-bold text-neg' : 'text-muted')}>
          {wallet ? `${wallet.kind === 'paylater' ? 'Tagihan' : 'Saldo'} wallet ${rupiah(shownAmount(wallet))}` : 'Wallet tidak ditemukan'}
        </p>
      </div>
      {short && (
        <p role="alert" className="mt-2 px-2 text-sm text-neg">
          Saldo tidak mencukupi. Kurangi nominalnya atau pilih catatan manual.
        </p>
      )}

      <div className="mt-3.5 overflow-hidden rounded-card bg-[var(--inset)]">
        <div className={KROW}>
          {wallet ? <WalletMark name={wallet.name} kind={wallet.kind} size={42} /> : <KTile icon="av-wallet" tint="slate" />}
          <span className="min-w-0 flex-1 text-[16px] font-semibold">Wallet</span>
          <span className="min-w-0 truncate text-[15px] text-muted">{wallet?.name ?? 'Wallet tidak ditemukan'}</span>
        </div>
        <div className={KROW}>
          <KTile icon="av-calendar" tint="blue" />
          <span className="min-w-0 flex-1 text-[16px] font-semibold">Jatuh tempo</span>
          <span className="shrink-0 text-[15px] text-muted">{dateLabel(item.next_due)}</span>
        </div>
        <label htmlFor="conf-note" className={KROW + ' !items-start'}>
          <span className="shrink-0 pt-0.5"><KTile icon="file" tint="teal" /></span>
          <span className="min-w-0 flex-1 py-1">
            <span className="block text-[16px] font-semibold">Keterangan</span>
            <textarea id="conf-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)}
                      placeholder="Internet rumah November"
                      className="mt-1 min-h-[64px] w-full resize-none rounded-xl bg-[var(--surface)] px-3 py-2 text-[15px] leading-snug text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-400" />
          </span>
        </label>
      </div>

      <label className={label}>Tanggal dicatat</label>
      <DateField value={date} onChange={(d) => { setDate(d); setError('') }} />

      <div className="mt-3.5 rounded-card bg-[var(--inset)] px-2 pb-1.5 pt-2">
        <div className="flex items-center justify-between px-3">
          <span className="text-[13px] font-medium text-muted">Waktu dicatat</span>
          <button type="button" onClick={() => setTime(clock())}
                  className="cursor-pointer text-[13px] font-semibold text-brand-600">
            Sekarang
          </button>
        </div>
        <TimeWheel compact value={time} onChange={setTime} />
      </div>

      {error && <p role="alert" className="mt-3 text-sm text-neg">{error}</p>}

      <button className={pillBtn + ' mt-5 w-full !min-h-[54px] text-base'}
              disabled={busy}>
        {busy ? 'Menyimpan...' : 'Catat sekarang'}
      </button>
    </form>
  )
}
