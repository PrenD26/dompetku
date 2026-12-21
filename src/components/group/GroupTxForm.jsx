import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { today } from '../../lib/finance/investasi'
import { pillBtn, input } from '../../lib/view/ui'
import MoneyInput from '../ui/MoneyInput'
import DateField from '../ui/DateField'
import TimeWheel from '../ui/TimeWheel'
import WalletPick from '../wallet/WalletPick'
import SegTabs from '../ui/SegTabs'
import Icon from '../ui/Icon'
import { CatTile } from '../layout/KelolaHead'
import { clock, timeLabel } from '../../lib/util/dates'

/* Form catatan tabungan bersama (redesain "clean"): nominal besar di atas, chip nominal cepat,
   lalu baris-baris ringkas. Roda jam disembunyikan di balik tombol jam supaya form tidak panjang. */
const QUICK = [100000, 250000, 500000, 1000000]
const quickLabel = (n) => (n >= 1000000 ? `+${n / 1000000}jt` : `+${n / 1000}rb`)
const chip = 'min-h-9 cursor-pointer rounded-full bg-[var(--chip)] px-3.5 text-[13px] font-bold text-brand-600 hover:brightness-95'

export default function GroupTxForm({ group, balance, wallets = [], categories = [], item, onSaved, onClose, onDelete }) {
  const [kind, setKind] = useState(item?.kind ?? 'pemasukan')
  const [category, setCategory] = useState(item?.category ?? '')
  const [amount, setAmount] = useState(item ? String(item.amount) : '')
  const [note, setNote] = useState(item?.note ?? '')
  const [date, setDate] = useState(item?.occurred_on ?? today())
  /* Catatan lama tanpa jam dibiarkan kosong sampai pengguna menggeser rodanya;
     catatan baru otomatis memakai jam perangkat. */
  const [time, setTime] = useState(item ? timeLabel(item.occurred_time) : clock())
  const [showTime, setShowTime] = useState(false)
  const [walletId, setWalletId] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const nominal = Number(amount) || 0
  const available = balance + (item?.kind === 'pengeluaran' ? Number(item.amount) : 0)
  const isNewDeposit = !item && kind === 'pemasukan'
  const wallet = wallets.find((w) => w.id === walletId)
  const short = (kind === 'pengeluaran' && nominal > available) || (isNewDeposit && !!wallet && nominal > Number(wallet.balance))
  const isIn = kind === 'pemasukan'
  /* Kategori pengeluaran = kategori bawaan aplikasi (sama dengan menu lain). Nama kategori catatan lama yang
     tak ada di daftar tetap tampil sebagai pilihan, supaya tidak hilang diam-diam saat catatan diubah. */
  const options = [...categories, ...(category && !categories.some((c) => c.name === category) ? [{ id: '__lama', name: category, icon: null }] : [])]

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
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="m-0 text-xl font-extrabold">{item ? 'Ubah catatan' : isIn ? 'Catat setoran' : 'Catat pengeluaran'}</h3>
          <div className="mt-0.5 truncate text-[13px] text-muted">{group.name}</div>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup"
                className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--chip)] text-brand-600">
          <Icon name="x" size={18} />
        </button>
      </div>

      {item ? (
        <p className="mb-0 mt-3 text-xs font-bold text-muted">{item.kind === 'pemasukan' ? 'Setoran' : 'Pengeluaran'}</p>
      ) : (
        <SegTabs label="Jenis catatan" value={kind} className="mt-4"
                 onChange={(k) => { setKind(k); setCategory(''); setError('') }}
                 items={[{ key: 'pemasukan', label: 'Setoran' }, { key: 'pengeluaran', label: 'Pengeluaran' }]} />
      )}

      <div className="mt-6 text-center">
        <label htmlFor="grp-nominal" className="block text-[13px] font-semibold text-muted">Nominal</label>
        <div className="mt-1">
          <MoneyInput bare hero center id="grp-nominal" value={amount} onChange={(v) => { setAmount(v); setError('') }} />
        </div>
        {kind === 'pengeluaran' && <p className="mb-0 mt-1 text-xs text-muted">Saldo tabungan: {rupiah(available)}</p>}
        {short && <p role="alert" className="mb-0 mt-2 text-xs text-neg">Saldo tidak mencukupi.</p>}
      </div>

      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {QUICK.map((n) => (
          <button key={n} type="button" className={chip}
                  onClick={() => { setAmount(String(Math.min(nominal + n, 9999999999999))); setError('') }}>
            {quickLabel(n)}
          </button>
        ))}
      </div>

      {isNewDeposit && (
        <>
          <WalletPick wallets={wallets} value={walletId} onChange={setWalletId} title="Diambil dari wallet"
                      need={nominal} allowNone={false} />
          <p className="mb-0 mt-1 text-xs text-muted">Dicatat sebagai transfer dari walletmu.</p>
        </>
      )}
      {item?.ref_tx && (
        <p className="mb-0 mt-3 text-xs text-muted">Setoran ini terhubung ke walletmu. Mengubah nominal ikut menyesuaikan saldo wallet.</p>
      )}

      {kind === 'pengeluaran' && options.length > 0 && (
        <div className="mt-5">
          <div className="px-1 text-[13px] font-semibold text-muted">Kategori</div>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Kategori pengeluaran">
            {options.map((c) => {
              const on = category === c.name
              return (
                <button key={c.id} type="button" role="radio" aria-checked={on} onClick={() => setCategory(on ? '' : c.name)}
                        className={'flex min-h-11 cursor-pointer items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-[13px] font-bold '
                          + (on ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-ink')}>
                  <CatTile icon={c.icon} name={c.name} size={30} />{c.name}
                </button>
              )
            })}
          </div>
        </div>
      )}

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
        <input className={input + ' !min-h-14 !rounded-none !border-0 !bg-transparent px-4'} aria-label="Catatan"
               value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tambah catatan (opsional)" />
      </div>

      {error && <p role="alert" className="mt-3 rounded-xl bg-[#FBEAE8] px-3 py-2 text-sm text-neg">{error}</p>}
      <button className={pillBtn + ' mt-6 w-full'} disabled={busy || short}>
        {busy ? 'Menyimpan...' : item ? 'Simpan perubahan' : isIn ? 'Simpan setoran' : 'Simpan pengeluaran'}
      </button>
      {item && onDelete && (
        <button type="button" onClick={onDelete}
                className="mt-3 w-full cursor-pointer rounded-full bg-[var(--alert-bg)] px-4 py-3 text-sm font-bold text-neg">
          Hapus catatan
        </button>
      )}
    </form>
  )
}
