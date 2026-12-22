import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { targetInfo } from '../../lib/data/groups'
import { rupiah } from '../../lib/util/format'
import { toast, useToastFrom } from '../../lib/view/toast'
import IconTile from '../ui/IconTile'
import { BOX, SheetHead, AmountHead, TargetDate, SubmitBar } from './GroupFormParts'

/* Susunannya mengikuti form tujuan pribadi (GoalSheet): target besar di atas, kartu ikon + nama,
   tanggal target dengan pilihan cepat, tombol simpan menempel di dasar lembar. */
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
      <SheetHead title="Buat tabungan" onClose={onClose} disabled={busy} />

      <AmountHead id="grp-target" label="Target tabungan (opsional)" value={target} onChange={setTarget}>
        {perMonth > 0
          ? <>Sisihkan sekitar <b className="text-ink">{rupiah(perMonth)}</b> per bulan</>
          : 'Target tabungan (opsional)'}
      </AmountHead>

      <div className={BOX + ' mt-4 flex items-center gap-3 px-3.5 py-3'}>
        <IconTile soft tint={null} icon="users" size={52} className="bg-[var(--chip)] text-brand-600" />
        <label className="min-w-0 flex-1">
          <span className="block text-[12.5px] text-muted">Nama tabungan</span>
          <input value={name} maxLength={60} placeholder="Liburan Jepang" onChange={(e) => setName(e.target.value)}
                 className="w-full bg-transparent p-0 text-[16px] font-semibold text-ink placeholder:font-medium placeholder:text-muted focus:outline-none" />
        </label>
      </div>

      <TargetDate value={date} onChange={setDate} />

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

      <SubmitBar disabled={busy}>{busy ? 'Membuat...' : 'Buat tabungan'}</SubmitBar>
    </form>
  )
}
