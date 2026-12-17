import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { pillBtn, input } from '../../lib/view/ui'
import { toast, useToastFrom } from '../../lib/view/toast'
import MoneyInput from '../ui/MoneyInput'
import DateField from '../ui/DateField'
import Icon from '../ui/Icon'

const sect = 'mb-2 mt-5 px-1 text-xs font-bold text-muted'

export default function GroupCreate({ onSaved }) {
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [error, setError] = useState('')
  useToastFrom(error, setError)
  const [busy, setBusy] = useState(false)
  const [date, setDate] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    if (!name.trim()) return setError('Nama tabungan wajib diisi')
    setBusy(true)
    const { data, error } = await supabase.rpc('create_group', {
      p_name: name.trim(),
      p_target: Number(target) || null,
      p_date: date || null,
    })
    setBusy(false)
    if (error) return setError(error.message)
    onSaved(data)
    toast.success('Tabungan dibuat')
  }

  return (
    <form onSubmit={submit}>
      <h3 className="m-0 px-1 text-xl font-extrabold">Tabungan baru</h3>
      <p className="mb-0 mt-1 px-1 text-[13px] leading-relaxed text-muted">Beri nama dulu. Target boleh diisi nanti.</p>

      <div className="mt-4 rounded-card bg-[var(--chip2)] px-4 py-3">
        <label htmlFor="grp-nama" className="block text-xs text-muted">Nama tabungan</label>
        <input id="grp-nama" value={name} onChange={(e) => setName(e.target.value)} placeholder="Misal: Liburan Jepang"
               className="h-8 w-full bg-transparent p-0 text-[17px] font-bold text-ink focus:outline-none" />
      </div>

      <h4 className={sect}>Target (opsional)</h4>
      <div className="overflow-hidden rounded-card bg-[var(--chip2)] px-4">
        <div className="py-2.5">
          <label htmlFor="grp-target" className="block text-xs font-semibold text-muted">Nominal</label>
          <MoneyInput bare large id="grp-target" value={target} onChange={setTarget} />
        </div>
        <div aria-hidden="true" className="h-px bg-line" />
        <DateField bare label="Tanggal tercapai" short value={date} onChange={setDate} onClear={() => setDate('')} />
      </div>

      <p className="mb-0 mt-3.5 flex items-start gap-2.5 px-1 text-xs leading-relaxed text-muted">
        <Icon name="users" size={16} className="mt-0.5 shrink-0" />
        Maksimal 5 anggota. Kode undangan otomatis dibuat setelah tabungan jadi.
      </p>

      <button className={pillBtn + ' mt-6 w-full'} disabled={busy}>{busy ? 'Membuat...' : 'Buat tabungan'}</button>
    </form>
  )
}
