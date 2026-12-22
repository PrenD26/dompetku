import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { targetInfo } from '../../lib/data/groups'
import { addMonths } from '../../lib/util/dates'
import { rupiah } from '../../lib/util/format'
import { pillBtn } from '../../lib/view/ui'
import { toast, useToastFrom } from '../../lib/view/toast'
import MoneyInput from '../ui/MoneyInput'
import DateField from '../ui/DateField'
import Icon from '../ui/Icon'
import IconTile from '../ui/IconTile'

/* Susunannya mengikuti form tujuan pribadi (GoalSheet): target besar di atas, kartu ikon + nama,
   tanggal target dengan pilihan cepat, tombol simpan menempel di dasar lembar. */
const BOX = 'rounded-[24px] bg-[var(--inset)]'
const SHORTCUTS = [[3, '3 bulan'], [6, '6 bulan'], [12, '1 tahun']]
const MAX_MEMBERS = 5

export default function GroupCreate({ onSaved, onClose }) {
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)
  const [date, setDate] = useState('')

  const amount = Number(target) || 0
  const perMonth = date && amount > 0 ? targetInfo({ target_date: date, target_amount: amount }, 0).perMonth : 0
  const shortcuts = SHORTCUTS.map(([n, label]) => ({ label, date: addMonths(n) }))

  const submit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return setError('Nama tabungan wajib diisi')
    setBusy(true)
    const { data, error } = await supabase.rpc('create_group', {
      p_name: name.trim(),
      p_target: amount || null,
      p_date: date || null,
    })
    setBusy(false)
    if (error) return setError(error.message)
    onSaved(data)
    toast.success('Tabungan dibuat')
  }

  return (
    <form onSubmit={submit}>
      <div className="flex items-center gap-2">
        <h2 className="m-0 min-w-0 flex-1 truncate text-[22px] font-extrabold">Buat tabungan</h2>
        <button type="button" onClick={onClose} disabled={busy} aria-label="Tutup"
                className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--inset)] text-ink">
          <Icon name="x" size={16} />
        </button>
      </div>

      <div className="pt-5 text-center">
        <label htmlFor="grp-target" className="sr-only">Target tabungan (opsional)</label>
        <MoneyInput bare xl big center id="grp-target" value={target} onChange={setTarget} />
        <p className="mb-0 mt-1 text-[12.5px] tabular-nums text-muted">
          {perMonth > 0
            ? <>Sisihkan sekitar <b className="text-ink">{rupiah(perMonth)}</b> per bulan</>
            : 'Target tabungan (opsional)'}
        </p>
      </div>

      <div className={BOX + ' mt-4 flex items-center gap-3 px-3.5 py-3'}>
        <IconTile soft tint={null} icon="users" size={52} className="bg-[var(--chip)] text-brand-600" />
        <label className="min-w-0 flex-1">
          <span className="block text-[12.5px] text-muted">Nama tabungan</span>
          <input value={name} maxLength={60} placeholder="Liburan Jepang" onChange={(e) => setName(e.target.value)}
                 className="w-full bg-transparent p-0 text-[16px] font-semibold text-ink placeholder:font-medium placeholder:text-muted focus:outline-none" />
        </label>
      </div>

      <div className={BOX + ' mt-3 pb-3'}>
        <div className="px-4">
          <DateField bare label="Tanggal target (opsional)" title="Tanggal target" placeholder="Belum diatur"
                     value={date} shortcuts={shortcuts} onChange={setDate} onClear={() => setDate('')} />
        </div>
        <div className="flex gap-2 px-3">
          {shortcuts.map((s) => {
            const on = date === s.date
            return (
              <button key={s.label} type="button" aria-pressed={on} onClick={() => setDate(on ? '' : s.date)}
                      className={'min-h-11 flex-1 cursor-pointer rounded-full px-2 text-[13px] font-bold '
                        + (on ? 'bg-brand-500 text-white' : 'bg-[var(--chip)] text-brand-600')}>
                {s.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className={BOX + ' mt-3 flex items-center justify-between gap-3 px-4 py-3'}>
        <span className="min-w-0">
          <span className="block text-[15px] font-bold">Anggota</span>
          <span className="block text-[12.5px] text-muted">Maks. {MAX_MEMBERS}, ajak lewat kode</span>
        </span>
        <span aria-hidden="true" className="flex shrink-0 gap-[5px]">
          <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-brand-500 text-[11px] font-extrabold text-white">Aku</span>
          {Array.from({ length: MAX_MEMBERS - 1 }, (_, i) => (
            <span key={i} className="h-[30px] w-[30px] rounded-full border-[1.5px] border-dashed border-muted/60" />
          ))}
        </span>
      </div>

      <div className="sticky bottom-0 -mx-5 mt-4 px-5 pb-1 pt-3"
           style={{ background: 'linear-gradient(to top, var(--surface) 70%, transparent)' }}>
        <button type="submit" className={pillBtn + ' !min-h-14 w-full !text-base'} disabled={busy}>
          {busy ? 'Membuat...' : 'Buat tabungan'}
        </button>
      </div>
    </form>
  )
}
