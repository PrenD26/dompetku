import { useState } from 'react'
import { supabase } from '../../lib/data/supabase'
import { pillBtn, pillBtn2, input, label } from '../../lib/view/ui'
import { toast, useToastFrom } from '../../lib/view/toast'
import MoneyInput from '../ui/MoneyInput'
import DateField from '../ui/DateField'
export default function GroupCreate({ onSaved, onClose }) {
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
      <h3 className="text-lg font-extrabold">Buat tabungan bersama</h3>
      <label className={label}>Nama tabungan</label>
      <input className={input} value={name} onChange={(e) => setName(e.target.value)}
             placeholder="misal: Liburan Jepang" />
      <label className={label}>Target (opsional)</label>
      <MoneyInput value={target} onChange={setTarget} />
            <label className={label}>Target tanggal (opsional)</label>
     <DateField value={date} onChange={setDate} onClear={() => setDate('')} />
     <div className="mt-6 flex gap-2">
        <button type="button" className={pillBtn2 + ' px-6'} onClick={onClose}>Batal</button>
        <button className={pillBtn + ' flex-1'} disabled={busy}>{busy ? 'Membuat...' : 'Buat'}</button>
      </div>
    </form>
  )
}