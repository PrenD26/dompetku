import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { rupiah } from '../../lib/util/format'
import { today } from '../../lib/finance/investasi'
import WalletPick from '../wallet/WalletPick'
import SegTabs from '../ui/SegTabs'
import Icon from '../ui/Icon'
import { CatTile } from '../layout/KelolaHead'
import { clock, timeLabel } from '../../lib/util/dates'
import { BOX, CIRCLE, QCHIP, SheetHead, AmountHead, WhenNote, SubmitBar } from './GroupFormParts'

/* Form catatan tabungan bersama: susunannya sama dengan form lain (angka besar di atas, chip nominal cepat,
   kartu wallet atau kategori, lalu tanggal dan catatan). */
const QUICK = [100000, 250000, 500000, 1000000]
const quickLabel = (n) => (n >= 1000000 ? `+${n / 1000000}jt` : `+${n / 1000}rb`)
const TILE = 'flex min-h-[84px] min-w-0 cursor-pointer flex-col items-center gap-1.5 rounded-[22px] border-2 px-1 pb-2 pt-2.5 text-[12.5px] font-semibold text-ink '

export default function GroupTxForm({ group, balance, wallets = [], categories = [], item, onSaved, onClose, onDelete }) {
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
  const isIn = kind === 'pemasukan'
  /* Saldo tanpa catatan yang sedang diubah, supaya keterangan "jadi Rp …" tidak menghitungnya dua kali. */
  const base = balance - (item ? (item.kind === 'pemasukan' ? 1 : -1) * Number(item.amount) : 0)
  const goal = Number(group.target_amount) || 0
  const ofGoal = goal > 0 ? ` dari ${rupiah(goal)}` : ''
  let caption
  if (short) caption = isIn ? 'Saldo wallet tidak mencukupi' : 'Saldo tabungan tidak mencukupi'
  else if (nominal > 0) caption = isIn ? `Tabungan jadi ${rupiah(base + nominal)}${ofGoal}` : `Saldo tabungan jadi ${rupiah(base - nominal)}`
  else caption = isIn && goal > 0 ? `Terkumpul ${rupiah(base)}${ofGoal}` : `Saldo tabungan ${rupiah(base)}`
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
      <SheetHead title={item ? 'Ubah catatan' : isIn ? 'Catat setoran' : 'Catat pengeluaran'} sub={item ? `${item.kind === 'pemasukan' ? 'Setoran' : 'Pengeluaran'}, ${group.name}` : group.name} onClose={onClose}>
        {item && onDelete && (
          <button type="button" className={CIRCLE + ' text-neg'} onClick={onDelete} aria-label="Hapus catatan" disabled={busy}>
            <Icon name="trash" size={18} />
          </button>
        )}
      </SheetHead>

      {!item && (
        <SegTabs label="Jenis catatan" value={kind} className="mt-3"
                 onChange={(k) => { setKind(k); setCategory(''); setError('') }}
                 items={[{ key: 'pemasukan', label: 'Setoran' }, { key: 'pengeluaran', label: 'Pengeluaran' }]} />
      )}

      <AmountHead id="grp-nominal" label="Nominal" alert={short} value={amount} onChange={(v) => { setAmount(v); setError('') }}>
        {caption}
      </AmountHead>

      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {QUICK.map((n) => (
          <button key={n} type="button" className={QCHIP}
                  onClick={() => { setAmount(String(Math.min(nominal + n, 9999999999999))); setError('') }}>
            {quickLabel(n)}
          </button>
        ))}
      </div>

      {isNewDeposit && (
        <WalletPick card wallets={wallets} value={walletId} onChange={setWalletId} title="Diambil dari wallet"
                    need={nominal} allowNone={false} />
      )}
      {item?.ref_tx && (
        <p className="mb-0 mt-3 px-2 text-center text-[12.5px] text-muted">Setoran ini terhubung ke walletmu. Mengubah nominal ikut menyesuaikan saldo wallet.</p>
      )}

      {kind === 'pengeluaran' && options.length > 0 && (
        <div className={BOX + ' mt-3 px-2 pb-2 pt-3'}>
          <p className="m-0 mb-2 px-2 text-[14px] font-bold">Kategori</p>
          <div className="grid max-h-[184px] grid-cols-4 gap-1 overflow-y-auto overscroll-contain" role="radiogroup" aria-label="Kategori pengeluaran">
            {options.map((c) => {
              const on = category === c.name
              return (
                <button key={c.id} type="button" role="radio" aria-checked={on} onClick={() => setCategory(on ? '' : c.name)}
                        className={TILE + (on ? 'border-brand-500 bg-[var(--chip)]' : 'border-transparent')}>
                  <CatTile icon={c.icon} name={c.name} size={36} />
                  <span className="w-full truncate text-center">{c.name}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <WhenNote date={date} onDate={setDate} time={time} onTime={setTime} note={note} onNote={setNote} />

      {error && <p role="alert" className="mb-0 mt-3 px-2 text-sm text-neg">{error}</p>}
      <SubmitBar disabled={busy || short}>
        {busy ? 'Menyimpan...' : item ? 'Simpan perubahan' : isIn ? 'Simpan setoran' : 'Simpan pengeluaran'}
      </SubmitBar>
    </form>
  )
}
